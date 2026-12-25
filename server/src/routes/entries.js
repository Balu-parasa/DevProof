const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Entry = require('../models/entries');
const TestCase = require('../models/testcases');
const { recalculateEntryStatus, REQUIRED_CHECKLIST_ITEMS } = require('../utils/status');

const JWT_SECRET = process.env.JWT_SECRET;

// Auth middleware (reuses JWT from the auth route)
function auth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ message: 'No token' });
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Invalid token' });
  }
}

function handleError(res, err) {
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ message: err.message });
  }
  console.error(err);
  return res.status(500).json({ message: 'Server error' });
}

// Create entry
router.post('/', auth, async (req, res) => {
  try {
    let { projectName, task, aiTool, code, explanation, checklist } = req.body;
    if (!projectName || !task || !aiTool || !code) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    if (!Array.isArray(checklist)) checklist = [];
    const invalidChecklist = checklist.filter((item) => !REQUIRED_CHECKLIST_ITEMS.includes(item));
    if (invalidChecklist.length) return res.status(400).json({ message: 'Invalid checklist items' });

    const entry = new Entry({
      ownerId: req.user.id,
      projectName,
      task,
      aiTool,
      code,
      explanation: explanation || '',
      checklist,
      status: 'Unverified'
    });
    await entry.save();
    res.status(201).json(entry);
  } catch (err) {
    handleError(res, err);
  }
});

// List entries (own only)
router.get('/', auth, async (req, res) => {
  try {
    const entries = await Entry.find({ ownerId: req.user.id });
    res.json(entries);
  } catch (err) {
    handleError(res, err);
  }
});

// Read single entry (own only)
router.get('/:id', auth, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid ID' });
  }
  try {
    const entry = await Entry.findOne({ _id: req.params.id, ownerId: req.user.id });
    if (!entry) return res.status(404).json({ message: 'Entry not found' });
    res.json(entry);
  } catch (err) {
    handleError(res, err);
  }
});

// Update entry (only fields from allowedFields, never ownerId or status)
router.put('/:id', auth, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid ID' });
  }
  try {
    const allowed = ['projectName', 'task', 'aiTool', 'code', 'explanation', 'checklist'];
    const updates = {};
    for (const key of allowed) {
      if (key in req.body) updates[key] = req.body[key];
    }

    const existing = await Entry.findOne({ _id: req.params.id, ownerId: req.user.id });
    if (!existing) return res.status(404).json({ message: 'Entry not found' });

    const codeChanged = 'code' in updates && updates.code !== existing.code;

    if (codeChanged) {
      existing.code = updates.code;
      if ('projectName' in updates) existing.projectName = updates.projectName;
      if ('task' in updates) existing.task = updates.task;
      if ('aiTool' in updates) existing.aiTool = updates.aiTool;
      if ('explanation' in updates) existing.explanation = updates.explanation;
      existing.checklist = [];
      existing.status = 'Unverified';

      await existing.save();
      await TestCase.deleteMany({ entryId: existing._id });
      return res.json(existing);
    }

    const entry = await Entry.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.user.id },
      updates,
      { new: true, runValidators: true }
    );
    const updated = await recalculateEntryStatus(entry._id);
    res.json(updated);
  } catch (err) {
    handleError(res, err);
  }
});

// Delete entry (also delete its test cases)
router.delete('/:id', auth, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid ID' });
  }
  try {
    const entry = await Entry.findOneAndDelete({ _id: req.params.id, ownerId: req.user.id });
    if (!entry) return res.status(404).json({ message: 'Entry not found' });
    await TestCase.deleteMany({ entryId: entry._id });
    res.json({ message: 'Entry deleted' });
  } catch (err) {
    handleError(res, err);
  }
});

module.exports = router;
