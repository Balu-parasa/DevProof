const mongoose = require('mongoose');

const entrySchema = new mongoose.Schema({
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    projectName: { type: String, required: true },
    task: { type: String, required: true },
    aiTool: { type: String, required: true },
    code: { type: String, required: true },
    explanation: { type: String, default: '' },
    checklist: [{
      type: String,
      enum: ['input validation', 'authentication', 'no exposed secrets', 'error handling']
    }],
    status: {
      type: String,
      enum: ['Unverified', 'Tested', 'Verified'],
      default: 'Unverified'
    }
  }, { timestamps: true });

module.exports = mongoose.model('Entry', entrySchema);
