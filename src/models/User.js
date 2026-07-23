const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 255,
    },
    mobileNumber: { type: String, required: true, trim: true, maxlength: 20, index: true },
    passwordHash: { type: String, required: true, select: false },
    referralCode: { type: String, required: true, unique: true, uppercase: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    // Monetary fields stored as Number rounded to 2dp (see utils/money.round2).
    walletBalance: { type: Number, default: 0, min: 0 },
    totalRoiEarned: { type: Number, default: 0, min: 0 },
    totalLevelIncomeEarned: { type: Number, default: 0, min: 0 },
    accountStatus: {
      type: String,
      enum: ['active', 'suspended', 'blocked'],
      default: 'active',
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id,
    fullName: this.fullName,
    email: this.email,
    mobileNumber: this.mobileNumber,
    referralCode: this.referralCode,
    referredBy: this.referredBy,
    walletBalance: this.walletBalance,
    totalRoiEarned: this.totalRoiEarned,
    totalLevelIncomeEarned: this.totalLevelIncomeEarned,
    accountStatus: this.accountStatus,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
