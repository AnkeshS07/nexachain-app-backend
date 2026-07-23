const mongoose = require('mongoose');

const roiHistorySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    investment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Investment',
      required: true,
      index: true,
    },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
    status: {
      type: String,
      enum: ['Credited', 'Failed'],
      default: 'Credited',
    },
  },
  { timestamps: true }
);

// Primary idempotency guard: one ROI credit per investment per calendar day
roiHistorySchema.index({ investment: 1, date: 1 }, { unique: true });
roiHistorySchema.index({ user: 1, date: -1 });

module.exports = mongoose.model('RoiHistory', roiHistorySchema);
