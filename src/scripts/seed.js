const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../config/db');
const { env } = require('../config/env');
const User = require('../models/User');
const Investment = require('../models/Investment');
const { generateReferralCode } = require('../utils/generateReferralCode');
const { addDays, startOfDay, round2 } = require('../utils/money');
const { logger } = require('../utils/logger');

async function createUser({ fullName, email, password, referredBy = null }) {
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);
  return User.create({
    fullName,
    email,
    mobileNumber: '9999999999',
    passwordHash,
    referralCode: generateReferralCode(),
    referredBy,
  });
}

async function main() {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Investment.deleteMany({}),
  ]);

  // Clear related collections for a clean demo
  const RoiHistory = require('../models/RoiHistory');
  const ReferralIncome = require('../models/ReferralIncome');
  const JobRun = require('../models/JobRun');
  await Promise.all([
    RoiHistory.deleteMany({}),
    ReferralIncome.deleteMany({}),
    JobRun.deleteMany({}),
  ]);

  const password = 'Password123!';
  const users = [];
  let parent = null;

  for (let i = 1; i <= 6; i += 1) {
    const user = await createUser({
      fullName: `Demo User L${i}`,
      email: `user${i}@nexachain.demo`,
      password,
      referredBy: parent?._id || null,
    });
    users.push(user);
    parent = user;
    logger.info('Seeded user', { email: user.email, referralCode: user.referralCode });
  }

  const leaf = users[users.length - 1];
  const startDate = startOfDay(new Date(), env.CRON_TIMEZONE);
  const investment = await Investment.create({
    user: leaf._id,
    amount: round2(10000),
    planDetails: {
      planName: env.DEFAULT_PLAN_NAME,
      dailyRoiPercentage: env.DEFAULT_DAILY_ROI_PERCENTAGE,
      durationDays: env.DEFAULT_DURATION_DAYS,
    },
    startDate,
    endDate: addDays(startDate, env.DEFAULT_DURATION_DAYS - 1),
    dailyRoiPercentage: env.DEFAULT_DAILY_ROI_PERCENTAGE,
    status: 'Active',
  });

  console.log(
    JSON.stringify(
      {
        success: true,
        message: 'Seed complete',
        data: {
          password,
          users: users.map((u) => ({
            email: u.email,
            referralCode: u.referralCode,
            id: u._id,
          })),
          investmentId: investment._id,
          tip: 'Login as user1@nexachain.demo then run npm run job:roi',
        },
      },
      null,
      2
    )
  );

  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err);
  try {
    await disconnectDB();
  } catch (_) {
    /* ignore */
  }
  process.exit(1);
});
