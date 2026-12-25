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
  const hasFailedTest = testCases.some((tc) => tc.passed === false);
  const hasIssues = Boolean(entry.syntaxError) || (Array.isArray(entry.findings) && entry.findings.length > 0);

  let nextStatus = hasIssues ? 'Needs review' : 'Auto-checked';

  if (hasFailedTest) {
    entry.developerConfirmed = false;
  } else if (entry.developerConfirmed) {
    nextStatus = 'Verified';
  }

  if (entry.status !== nextStatus || hasFailedTest) {
    entry.status = nextStatus;
    await entry.save();
  }

  return entry;
}

module.exports = { recalculateEntryStatus, REQUIRED_CHECKLIST_ITEMS };
