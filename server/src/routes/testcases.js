const express = require('express');
const router = express.Router({ mergeParams: true });
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Entry = require('../models/entries');
const TestCase = require('../models/testcases');
const { recalculateEntryStatus } = require('../utils/status');

const JWT_SECRET = process.env.JWT_SECRET;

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

async function verifyEntryOwnership(req, res) {
  const { entryId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(entryId)) {
    res.status(400).json({ message: 'Invalid entry ID' });
    return null;
  }
  const entry = await Entry.findOne({ _id: entryId, ownerId: req.user.id });
  if (!entry) {
    res.status(404).json({ message: 'Entry not found' });
    return null;
  }
  return entry;
}

// List test cases for an entry
router.get('/', auth, async (req, res) => {
  try {
    const entry = await verifyEntryOwnership(req, res);
    if (!entry) return;
    const testCases = await TestCase.find({ entryId: entry._id });
    res.json(testCases);
  } catch (err) {
    handleError(res, err);
  }
});

// Create test case for an entry
router.post('/', auth, async (req, res) => {
  try {
    const entry = await verifyEntryOwnership(req, res);
    if (!entry) return;

    const { input, expected, actual, passed } = req.body;
    if (!input?.trim() || !expected?.trim() || !actual?.trim()) {
      return res.status(400).json({ message: 'Input, expected, and actual are required.' });
    }
    const testCase = new TestCase({
      entryId: entry._id,
      input: input.trim(),
      expected: expected.trim(),
      actual: actual.trim(),
      passed: Boolean(passed)
    });
    await testCase.save();

    const updatedEntry = await recalculateEntryStatus(entry._id);
    res.status(201).json({ testCase, status: updatedEntry.status });
  } catch (err) {
    handleError(res, err);
  }
});

// Update test case
router.put('/:id', auth, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid test case ID' });
  }
  try {
    const entry = await verifyEntryOwnership(req, res);
    if (!entry) return;

    const updates = {};
    for (const key of ['input', 'expected', 'actual', 'passed']) {
      if (key in req.body) updates[key] = req.body[key];
    }

    const testCase = await TestCase.findOneAndUpdate(
      { _id: req.params.id, entryId: entry._id },
      updates,
      { new: true, runValidators: true }
    );
    if (!testCase) return res.status(404).json({ message: 'Test case not found' });

    const updatedEntry = await recalculateEntryStatus(entry._id);
    res.json({ testCase, status: updatedEntry.status });
  } catch (err) {
    handleError(res, err);
  }
});

// Delete test case
router.delete('/:id', auth, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid test case ID' });
  }
  try {
    const entry = await verifyEntryOwnership(req, res);
    if (!entry) return;

    const testCase = await TestCase.findOneAndDelete({ _id: req.params.id, entryId: entry._id });
    if (!testCase) return res.status(404).json({ message: 'Test case not found' });

    const updatedEntry = await recalculateEntryStatus(entry._id);
    res.json({ message: 'Test case deleted', status: updatedEntry.status });
  } catch (err) {
    handleError(res, err);
  }
});

module.exports = router;
