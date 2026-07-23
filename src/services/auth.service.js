const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { StatusCodes } = require('http-status-codes');
const User = require('../models/User');
const { env } = require('../config/env');
const { AppError } = require('../utils/AppError');
const { generateReferralCode } = require('../utils/generateReferralCode');

function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRY,
  });
}

async function register({ fullName, email, mobileNumber, password, referralCode }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('Email already registered', StatusCodes.CONFLICT);
  }

  let referredBy = null;
  if (referralCode) {
    const referrer = await User.findOne({
      referralCode: referralCode.toUpperCase(),
      accountStatus: 'active',
    });
    if (!referrer) {
      throw new AppError('Invalid referral code', StatusCodes.BAD_REQUEST);
    }
    referredBy = referrer._id;
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  let code;
  let created = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    code = generateReferralCode();
    try {
      created = await User.create({
        fullName,
        email: email.toLowerCase(),
        mobileNumber,
        passwordHash,
        referralCode: code,
        referredBy,
      });
      break;
    } catch (err) {
      if (err.code === 11000 && err.keyPattern?.referralCode) continue;
      if (err.code === 11000 && err.keyPattern?.email) {
        throw new AppError('Email already registered', StatusCodes.CONFLICT);
      }
      throw err;
    }
  }

  if (!created) {
    throw new AppError('Could not generate unique referral code', StatusCodes.INTERNAL_SERVER_ERROR);
  }

  const token = signToken(created._id);
  return { user: created.toSafeObject(), token };
}

async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', StatusCodes.UNAUTHORIZED);
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    throw new AppError('Invalid email or password', StatusCodes.UNAUTHORIZED);
  }

  if (user.accountStatus !== 'active') {
    throw new AppError('Account is not active', StatusCodes.FORBIDDEN);
  }

  const token = signToken(user._id);
  return { user: user.toSafeObject(), token };
}

async function getMe(userId) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', StatusCodes.NOT_FOUND);
  return user.toSafeObject();
}

module.exports = { register, login, getMe, signToken };
