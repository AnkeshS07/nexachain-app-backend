const mongoose = require('mongoose');

const jobRunSchema = new mongoose.Schema(
  {
    jobName: { type: String, required: true },
    runDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['running', 'completed', 'failed'],
      default: 'running',
    },
    stats: {
      processed: { type: Number, default: 0 },
      credited: { type: Number, default: 0 },
      skippedDuplicate: { type: Number, default: 0 },
      completed: { type: Number, default: 0 },
      errors: { type: Number, default: 0 },
      referralCredits: { type: Number, default: 0 },
    },
    errorMessage: { type: String, default: null },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

jobRunSchema.index({ jobName: 1, runDate: 1 }, { unique: true });

module.exports = mongoose.model('JobRun', jobRunSchema);
