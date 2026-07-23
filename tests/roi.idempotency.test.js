const bcrypt = require('bcryptjs');
const User = require('../src/models/User');
const Investment = require('../src/models/Investment');
const RoiHistory = require('../src/models/RoiHistory');
const { processDailyRoi } = require('../src/services/roi.service');
const { generateReferralCode } = require('../src/utils/generateReferralCode');
const { addDays, startOfDay, round2 } = require('../src/utils/money');
const { env } = require('../src/config/env');

async function makeUser(overrides = {}) {
  return User.create({
    fullName: overrides.fullName || 'Test User',
    email: overrides.email || `u${Date.now()}${Math.random()}@test.com`,
    mobileNumber: '9876543210',
    passwordHash: await bcrypt.hash('Password123!', 10),
    referralCode: overrides.referralCode || generateReferralCode(),
    referredBy: overrides.referredBy || null,
  });
}

describe('ROI idempotency', () => {
  test('running processDailyRoi twice credits wallet only once', async () => {
    const upline = await makeUser({ email: 'upline@test.com' });
    const investor = await makeUser({
      email: 'investor@test.com',
      referredBy: upline._id,
    });

    const startDate = startOfDay(new Date(), env.CRON_TIMEZONE);
    const amount = 10000;
    await Investment.create({
      user: investor._id,
      amount,
      planDetails: {
        planName: 'Standard',
        dailyRoiPercentage: 1,
        durationDays: 30,
      },
      startDate,
      endDate: addDays(startDate, 29),
      dailyRoiPercentage: 1,
      status: 'Active',
    });

    const first = await processDailyRoi(startDate, { force: false });
    expect(first.credited).toBe(1);
    expect(first.skippedDuplicate).toBe(0);

    const afterFirst = await User.findById(investor._id);
    const expectedRoi = round2(amount * 0.01);
    expect(afterFirst.walletBalance).toBe(expectedRoi);
    expect(afterFirst.totalRoiEarned).toBe(expectedRoi);

    const uplineAfterFirst = await User.findById(upline._id);
    const expectedLevel = round2(expectedRoi * 0.1);
    expect(uplineAfterFirst.walletBalance).toBe(expectedLevel);

    const second = await processDailyRoi(startDate, { force: true });
    expect(second.credited).toBe(0);
    expect(second.skippedDuplicate).toBeGreaterThanOrEqual(1);

    const afterSecond = await User.findById(investor._id);
    expect(afterSecond.walletBalance).toBe(expectedRoi);
    expect(afterSecond.totalRoiEarned).toBe(expectedRoi);

    const uplineAfterSecond = await User.findById(upline._id);
    expect(uplineAfterSecond.walletBalance).toBe(expectedLevel);

    const roiCount = await RoiHistory.countDocuments({ user: investor._id });
    expect(roiCount).toBe(1);
  }, 60000);
});
