const mongoose = require('mongoose');
const Investment = require('../models/Investment');
const RoiHistory = require('../models/RoiHistory');
const JobRun = require('../models/JobRun');
const { round2, startOfDay, toDayKey } = require('../utils/money');
const { env } = require('../config/env');
const { logger } = require('../utils/logger');
const { creditWallet } = require('./wallet.service');
const { distributeLevelIncome } = require('./referral.service');

const JOB_NAME = 'dailyRoi';
/** Cursor batch size for Active investment scan (scalability). */
const INVESTMENT_CURSOR_BATCH = 200;
/** Recover jobs left "running" after crash / killed process. */
const STALE_RUNNING_MS = 30 * 60 * 1000;

function isDuplicateKeyError(err) {
  return err && (err.code === 11000 || err.code === 11001);
}

function isTransactionUnsupported(err) {
  const msg = err?.message || '';
  return (
    msg.includes('Transaction numbers are only allowed') ||
    msg.includes('replica set') ||
    err?.code === 20
  );
}

/** Memory-server / catalog races during tests; safe to retry without a session. */
function isTransientWriteError(err) {
  const msg = err?.message || '';
  return (
    msg.includes('catalog changes') ||
    msg.includes('please retry') ||
    Boolean(err?.errorLabels?.includes('TransientTransactionError'))
  );
}

function isStaleRunning(job) {
  if (!job || job.status !== 'running') return false;
  const started = job.startedAt ? new Date(job.startedAt).getTime() : 0;
  return Date.now() - started > STALE_RUNNING_MS;
}

async function creditOneInvestment(investment, runDate, dayKey, useSession) {
  const roiAmount = round2((investment.amount * investment.dailyRoiPercentage) / 100);

  const run = async (session) => {
    try {
      await RoiHistory.create(
        [
          {
            user: investment.user,
            investment: investment._id,
            amount: roiAmount,
            date: runDate,
            status: 'Credited',
          },
        ],
        session ? { session } : undefined
      );
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        const dupErr = new Error('DUPLICATE_ROI');
        dupErr.code = 'DUPLICATE_ROI';
        throw dupErr;
      }
      throw err;
    }

    await creditWallet(investment.user, roiAmount, session, {
      totalRoiEarned: roiAmount,
    });

    const referralResult = await distributeLevelIncome({
      sourceUserId: investment.user,
      roiAmount,
      sourceInvestmentId: investment._id,
      date: runDate,
      session,
    });

    const endDay = startOfDay(investment.endDate, env.CRON_TIMEZONE);
    let completed = false;
    if (runDate.getTime() >= endDay.getTime()) {
      await Investment.updateOne(
        { _id: investment._id },
        { $set: { status: 'Completed' } },
        session ? { session } : undefined
      );
      completed = true;
    }

    return { referralCredits: referralResult.credited, completed };
  };

  if (!useSession) {
    return run(null);
  }

  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const result = await run(session);
    await session.commitTransaction();
    return result;
  } catch (err) {
    try {
      await session.abortTransaction();
    } catch (_) {
      /* ignore */
    }
    if (isTransactionUnsupported(err) || isTransientWriteError(err)) {
      logger.warn('Transaction unavailable or transient — falling back to non-transactional credit', {
        investmentId: String(investment._id),
        error: err.message,
      });
      return run(null);
    }
    throw err;
  } finally {
    session.endSession();
  }
}

async function reopenJobRun(runDate) {
  return JobRun.findOneAndUpdate(
    { jobName: JOB_NAME, runDate },
    {
      status: 'running',
      startedAt: new Date(),
      finishedAt: null,
      errorMessage: null,
      stats: {
        processed: 0,
        credited: 0,
        skippedDuplicate: 0,
        completed: 0,
        errors: 0,
        referralCredits: 0,
      },
    },
    { new: true }
  );
}

/**
 * Process daily ROI for all eligible Active investments.
 * Idempotent via unique { investment, date } on RoiHistory + JobRun lock.
 * Uses a cursor so large Active sets are not loaded entirely into memory.
 */
async function processDailyRoi(targetDate = new Date(), options = {}) {
  const { force = false } = options;
  const runDate = startOfDay(targetDate, env.CRON_TIMEZONE);
  const dayKey = toDayKey(targetDate, env.CRON_TIMEZONE);

  const stats = {
    processed: 0,
    credited: 0,
    skippedDuplicate: 0,
    completed: 0,
    errors: 0,
    referralCredits: 0,
    dayKey,
  };

  logger.info('ROI job started', { dayKey, force });

  let jobRun = null;
  try {
    jobRun = await JobRun.create({
      jobName: JOB_NAME,
      runDate,
      status: 'running',
      startedAt: new Date(),
    });
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err;

    const existing = await JobRun.findOne({ jobName: JOB_NAME, runDate });
    if (existing?.status === 'running' && !force && !isStaleRunning(existing)) {
      logger.warn('ROI job already running for date — skipping', { dayKey });
      return { ...stats, alreadyRunning: true, message: 'Job already running' };
    }

    if (isStaleRunning(existing)) {
      logger.warn('Recovering stale ROI job lock', {
        dayKey,
        startedAt: existing.startedAt,
        staleAfterMs: STALE_RUNNING_MS,
      });
    }

    // Completed earlier today: reopen so NEW investments can still be credited.
    // Already-paid investments are skipped by RoiHistory unique { investment, date }.
    if (existing?.status === 'completed' && !force) {
      logger.info('ROI job previously completed — reopening for any unpaid investments', {
        dayKey,
      });
    }

    jobRun = await reopenJobRun(runDate);
  }

  let useSession = !env.isTest;

  try {
    const cursor = Investment.find({
      status: 'Active',
      startDate: { $lte: runDate },
      endDate: { $gte: runDate },
    })
      .lean()
      .cursor({ batchSize: INVESTMENT_CURSOR_BATCH });

    for await (const investment of cursor) {
      stats.processed += 1;

      const existingRoi = await RoiHistory.findOne({
        investment: investment._id,
        date: runDate,
      }).lean();

      if (existingRoi) {
        stats.skippedDuplicate += 1;
        logger.info('Skipped duplicate ROI (pre-check)', {
          investmentId: String(investment._id),
          dayKey,
        });
        continue;
      }

      try {
        const result = await creditOneInvestment(investment, runDate, dayKey, useSession);
        stats.credited += 1;
        stats.referralCredits += result.referralCredits;
        if (result.completed) stats.completed += 1;
      } catch (creditErr) {
        if (creditErr.code === 'DUPLICATE_ROI') {
          stats.skippedDuplicate += 1;
          logger.info('Skipped duplicate ROI (unique index)', {
            investmentId: String(investment._id),
            dayKey,
          });
          continue;
        }
        if (isTransactionUnsupported(creditErr) || isTransientWriteError(creditErr)) {
          useSession = false;
          try {
            const result = await creditOneInvestment(investment, runDate, dayKey, false);
            stats.credited += 1;
            stats.referralCredits += result.referralCredits;
            if (result.completed) stats.completed += 1;
            continue;
          } catch (retryErr) {
            if (retryErr.code === 'DUPLICATE_ROI') {
              stats.skippedDuplicate += 1;
              continue;
            }
            stats.errors += 1;
            logger.error('ROI processing failed for investment', {
              investmentId: String(investment._id),
              error: retryErr.message,
            });
            continue;
          }
        }
        stats.errors += 1;
        logger.error('ROI processing failed for investment', {
          investmentId: String(investment._id),
          error: creditErr.message,
        });
      }
    }

    if (jobRun) {
      await JobRun.updateOne(
        { _id: jobRun._id },
        {
          $set: {
            status: 'completed',
            stats,
            finishedAt: new Date(),
          },
        }
      );
    }

    logger.info('ROI job completed', stats);
    return stats;
  } catch (err) {
    if (jobRun) {
      await JobRun.updateOne(
        { _id: jobRun._id },
        {
          $set: {
            status: 'failed',
            errorMessage: err.message,
            finishedAt: new Date(),
            stats,
          },
        }
      );
    }
    logger.error('ROI job failed', { error: err.message, dayKey });
    throw err;
  }
}

module.exports = { processDailyRoi, JOB_NAME, STALE_RUNNING_MS, INVESTMENT_CURSOR_BATCH };
