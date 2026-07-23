const User = require('../models/User');
const { round2 } = require('../utils/money');

/**
 * Atomically credit wallet and optional denormalized totals via $inc.
 */
async function creditWallet(userId, amount, session, extras = {}) {
  const inc = { walletBalance: round2(amount) };
  if (extras.totalRoiEarned) inc.totalRoiEarned = round2(extras.totalRoiEarned);
  if (extras.totalLevelIncomeEarned) {
    inc.totalLevelIncomeEarned = round2(extras.totalLevelIncomeEarned);
  }

  const options = { new: true };
  if (session) options.session = session;

  return User.findByIdAndUpdate(userId, { $inc: inc }, options);
}

module.exports = { creditWallet };
