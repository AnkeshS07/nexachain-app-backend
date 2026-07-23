const mongoose = require('mongoose');

const referralIncomeSchema = new mongoose.Schema(
  {
    beneficiary: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    source: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    level: { type: Number, required: true, min: 1 },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
    sourceInvestment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Investment',
      required: true,
    },
  },
  { timestamps: true }
);

referralIncomeSchema.index({ beneficiary: 1, date: -1 });
referralIncomeSchema.index(
  { sourceInvestment: 1, beneficiary: 1, level: 1, date: 1 },
  { unique: true }
);

module.exports = mongoose.model('ReferralIncome', referralIncomeSchema);
