const Entry = require('../models/entries');
const TestCase = require('../models/testcases');

const REQUIRED_CHECKLIST_ITEMS = [
  'input validation',
  'authentication',
  'no exposed secrets',
  'error handling'
];

async function recalculateEntryStatus(entryId) {
  const entry = await Entry.findById(entryId);
  if (!entry) return null;

  const testCases = await TestCase.find({ entryId });
  const allTestsPass = testCases.length >= 3 && testCases.every((tc) => tc.passed === true);
  const hasAllChecklist = REQUIRED_CHECKLIST_ITEMS.every((item) => entry.checklist.includes(item));
  const hasExplanation = typeof entry.explanation === 'string' && entry.explanation.trim().length >= 50;

  let nextStatus = 'Unverified';
  if (allTestsPass && hasAllChecklist && hasExplanation) {
    nextStatus = 'Verified';
  } else if (allTestsPass) {
    nextStatus = 'Tested';
  }

  if (entry.status !== nextStatus) {
    entry.status = nextStatus;
    await entry.save();
  }

  return entry;
}

module.exports = { recalculateEntryStatus, REQUIRED_CHECKLIST_ITEMS };
