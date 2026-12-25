const mongoose = require('mongoose');

const testcaseSchema = new mongoose.Schema(
  {
    entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true },
    input: { type: String },
    expected: { type: String },
    actual: { type: String },
    passed: { type: Boolean, default: false }
  },
  { timestamps: true }
);

module.exports = mongoose.model('TestCase', testcaseSchema);
