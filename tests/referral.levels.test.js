const bcrypt = require('bcryptjs');
const User = require('../src/models/User');
const Investment = require('../src/models/Investment');
const ReferralIncome = require('../src/models/ReferralIncome');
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

describe('Multi-level referral income', () => {
  test('credits 5 upline levels at configured percents of daily ROI', async () => {
    const L1 = await makeUser({ email: 'l1@test.com' });
    const L2 = await makeUser({ email: 'l2@test.com', referredBy: L1._id });
    const L3 = await makeUser({ email: 'l3@test.com', referredBy: L2._id });
    const L4 = await makeUser({ email: 'l4@test.com', referredBy: L3._id });
    const L5 = await makeUser({ email: 'l5@test.com', referredBy: L4._id });
    const investor = await makeUser({
      email: 'deep-investor@test.com',
      referredBy: L5._id,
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

    const stats = await processDailyRoi(startDate, { force: false });
    expect(stats.credited).toBe(1);
    expect(stats.referralCredits).toBe(5);

    const roi = round2(amount * 0.01);
    const expected = env.levelPercents.map((p) => round2((roi * p) / 100));
    // Chain above investor: L5(level1), L4(2), L3(3), L2(4), L1(5)
    const chain = [L5, L4, L3, L2, L1];
    for (let i = 0; i < chain.length; i += 1) {
      const u = await User.findById(chain[i]._id);
      expect(u.walletBalance).toBe(expected[i]);
      expect(u.totalLevelIncomeEarned).toBe(expected[i]);
    }

    const incomeCount = await ReferralIncome.countDocuments({ source: investor._id });
    expect(incomeCount).toBe(5);
  }, 60000);

  test('skips inactive upline but continues walk', async () => {
    const root = await makeUser({ email: 'root-active@test.com' });
    const mid = await makeUser({
      email: 'mid-inactive@test.com',
      referredBy: root._id,
      // accountStatus set after create
    });
    mid.accountStatus = 'suspended';
    await mid.save();

    const investor = await makeUser({
      email: 'skip-investor@test.com',
      referredBy: mid._id,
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

    await processDailyRoi(startDate, { force: false });

    const midAfter = await User.findById(mid._id);
    expect(midAfter.walletBalance).toBe(0);

    const rootAfter = await User.findById(root._id);
    // mid is level 1 (skipped); root is level 2 → 5% of ROI
    const roi = round2(amount * 0.01);
    expect(rootAfter.walletBalance).toBe(round2((roi * env.levelPercents[1]) / 100));
  }, 60000);
});
