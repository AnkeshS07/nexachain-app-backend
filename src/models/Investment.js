const mongoose = require('mongoose');

const planDetailsSchema = new mongoose.Schema(
  {
    planName: { type: String, required: true },
    dailyRoiPercentage: { type: Number, required: true, min: 0 },
    durationDays: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const investmentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Bounds enforced at API layer (MIN/MAX_INVESTMENT); min 0 keeps historical docs valid.
    amount: { type: Number, required: true, min: 0 },
    planDetails: { type: planDetailsSchema, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    dailyRoiPercentage: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['Active', 'Completed', 'Cancelled'],
      default: 'Active',
      index: true,
    },
  },
  { timestamps: true }
);

investmentSchema.index({ user: 1, status: 1 });
investmentSchema.index({ status: 1, endDate: 1 });
investmentSchema.index({ status: 1, startDate: 1, endDate: 1 });

module.exports = mongoose.model('Investment', investmentSchema);
