const mongoose = require('mongoose');

const findingSchema = new mongoose.Schema(
  {
    rule: { type: String, required: true },
    line: { type: Number, required: true },
    severity: { type: String, enum: ['High', 'Medium', 'Low'], required: true },
    suggestedFix: { type: String, required: true }
  },
  { _id: false }
);

const autoChecklistSchema = new mongoose.Schema(
  {
    item: { type: String, required: true },
    result: { type: String, enum: ['No issue found', 'Needs review', 'Not applicable'], required: true },
    lines: [{ type: Number }]
  },
  { _id: false }
);

const findingNoteSchema = new mongoose.Schema(
  {
    findingIndex: { type: Number, required: true },
    note: { type: String, required: true }
  },
  { _id: false }
);

const suggestedTestSchema = new mongoose.Schema(
  {
    input: { type: String, required: true },
    expected: { type: String, required: true }
  },
  { _id: false }
);

const entrySchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    projectName: { type: String, required: true },
    task: { type: String, required: true },
    aiTool: { type: String, required: true },
    code: { type: String, required: true },
    explanation: { type: String, default: '' },
    checklist: [
      {
        type: String,
        enum: ['input validation', 'authentication', 'no exposed secrets', 'error handling']
      }
    ],
    autoChecklist: [autoChecklistSchema],
    developerConfirmed: { type: Boolean, default: false },
    findingNotes: [findingNoteSchema],
    status: {
      type: String,
      enum: ['Needs review', 'Auto-checked', 'Verified', 'Unverified', 'Tested'],
      default: 'Needs review'
    },
    riskLevel: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: 'Low'
    },
    syntaxError: { type: String, default: null },
    findings: [findingSchema],
    explanationOutline: {
      functions: [{ type: String }],
      imports: [{ type: String }],
      routes: [{ type: String }]
    },
    suggestedTests: [suggestedTestSchema]
  },
  { timestamps: true }
);

module.exports = mongoose.model('Entry', entrySchema);
