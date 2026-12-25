const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Entry = require('../models/entries');
const TestCase = require('../models/testcases');
const { recalculateEntryStatus, REQUIRED_CHECKLIST_ITEMS } = require('../utils/status');
const { analyzeCode } = require('../utils/analyzer');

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

    const analysis = analyzeCode(code);
    const hasIssues = Boolean(analysis.syntaxError) || analysis.findings.length > 0;

    const entry = new Entry({
      ownerId: req.user.id,
      projectName,
      task,
      aiTool,
      code,
      explanation: explanation || '',
      checklist,
      developerConfirmed: false,
      findingNotes: [],
      status: hasIssues ? 'Needs review' : 'Auto-checked',
      ...analysis
    });
    await entry.save();
    res.status(201).json(entry);
  } catch (err) {
    handleError(res, err);
  }
});

function needsReanalysis(entry) {
  return !Array.isArray(entry.autoChecklist) || entry.autoChecklist.length === 0 || !entry.explanationOutline;
}

async function reanalyzeEntry(entry) {
  const analysis = analyzeCode(entry.code);
  const hasIssues = Boolean(analysis.syntaxError) || analysis.findings.length > 0;
  entry.findings = analysis.findings;
  entry.riskLevel = analysis.riskLevel;
  entry.syntaxError = analysis.syntaxError;
  entry.autoChecklist = analysis.autoChecklist;
  entry.explanationOutline = analysis.explanationOutline;
  entry.suggestedTests = analysis.suggestedTests;
  entry.developerConfirmed = false;
  entry.findingNotes = [];
  entry.status = hasIssues ? 'Needs review' : 'Auto-checked';
  await entry.save();
  return entry;
}

// List entries (own only)
router.get('/', auth, async (req, res) => {
  try {
    const entries = await Entry.find({ ownerId: req.user.id });
    for (let i = 0; i < entries.length; i += 1) {
      if (needsReanalysis(entries[i])) {
        entries[i] = await reanalyzeEntry(entries[i]);
      }
    }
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
    let entry = await Entry.findOne({ _id: req.params.id, ownerId: req.user.id });
    if (!entry) return res.status(404).json({ message: 'Entry not found' });
    if (needsReanalysis(entry)) {
      entry = await reanalyzeEntry(entry);
    }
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
      const analysis = analyzeCode(updates.code);
      const hasIssues = Boolean(analysis.syntaxError) || analysis.findings.length > 0;
      existing.code = updates.code;
      if ('projectName' in updates) existing.projectName = updates.projectName;
      if ('task' in updates) existing.task = updates.task;
      if ('aiTool' in updates) existing.aiTool = updates.aiTool;
      if ('explanation' in updates) existing.explanation = updates.explanation;
      existing.checklist = [];
      existing.developerConfirmed = false;
      existing.findingNotes = [];
      existing.status = hasIssues ? 'Needs review' : 'Auto-checked';
      existing.findings = analysis.findings;
      existing.riskLevel = analysis.riskLevel;
      existing.syntaxError = analysis.syntaxError;
      existing.autoChecklist = analysis.autoChecklist;
      existing.explanationOutline = analysis.explanationOutline;
      existing.suggestedTests = analysis.suggestedTests;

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

// Bulk confirm Auto-checked entries
router.post('/bulk-confirm', auth, async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'Select at least one entry' });
    }
    const validIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
    const entries = await Entry.find({
      _id: { $in: validIds },
      ownerId: req.user.id,
      status: 'Auto-checked'
    });

    const confirmedIds = [];
    for (const entry of entries) {
      const failed = await TestCase.exists({ entryId: entry._id, passed: false });
      if (failed) continue;
      entry.developerConfirmed = true;
      entry.status = 'Verified';
      await entry.save();
      confirmedIds.push(entry._id);
    }

    res.json({ confirmedIds });
  } catch (err) {
    handleError(res, err);
  }
});

// Developer confirm single entry
router.post('/:id/confirm', auth, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid ID' });
  }
  try {
    const entry = await Entry.findOne({ _id: req.params.id, ownerId: req.user.id });
    if (!entry) return res.status(404).json({ message: 'Entry not found' });

    const failed = await TestCase.exists({ entryId: entry._id, passed: false });
    if (failed) {
      return res.status(400).json({ message: 'Cannot confirm while a test case is failing.' });
    }

    const findings = Array.isArray(entry.findings) ? entry.findings : [];
    if (findings.length > 0) {
      const notes = Array.isArray(req.body.findingNotes) ? req.body.findingNotes : [];
      for (let i = 0; i < findings.length; i += 1) {
        const match = notes.find((n) => n.findingIndex === i);
        if (!match || typeof match.note !== 'string' || match.note.trim().length < 20) {
          return res.status(400).json({
            message: `Please write a note of at least 20 characters for finding #${i + 1}.`
          });
        }
      }
      entry.findingNotes = notes.map((n) => ({
        findingIndex: n.findingIndex,
        note: n.note.trim()
      }));
    }

    entry.developerConfirmed = true;
    entry.status = 'Verified';
    await entry.save();
    res.json(entry);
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
