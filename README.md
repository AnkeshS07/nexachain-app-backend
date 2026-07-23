# Nexachain Backend

Express + MongoDB API for the Nexachain MERN assessment: daily ROI, multi-level referral income, wallet credits, and idempotent cron processing.

## Stack

- Node.js + Express
- MongoDB + Mongoose
- JWT + bcrypt
- Zod validation
- Helmet, CORS, express-rate-limit
- node-cron (daily ROI at midnight IST)
- Jest + mongodb-memory-server

## Architecture

```
routes → middleware (auth / zod / rate-limit)
      → controllers (thin, asyncHandler)
      → services (business logic)
      → models
jobs/dailyRoiJob.js → services/roi.service.js
```

## Quick start

```bash
cp .env.example .env
npm install
npm run dev
```

- API: `http://localhost:5000`
- Health: `GET /health`

### Optional demo seed

```bash
npm run seed
```

Demo password: `Password123!`  
Emails: `user1@nexachain.demo` … `user6@nexachain.demo`

### Manual ROI (idempotency demo)

```bash
npm run job:roi
npm run job:roi -- --force
```

Second run must **not** double-credit wallets (`skippedDuplicate >= 1`).

## Environment variables

| Variable | Description | Example |
|---|---|---|
| `NODE_ENV` | Runtime | `development` |
| `PORT` | API port | `5000` |
| `MONGO_URI` | Mongo connection string | `mongodb://127.0.0.1:27017/nexachain` |
| `JWT_SECRET` | JWT signing secret (min 16 chars) | long random string |
| `JWT_EXPIRY` | Access token expiry | `7d` |
| `CLIENT_URL` | CORS allowed origin (frontend URL) | `http://localhost:5173` |
| `CRON_SCHEDULE` | node-cron expression | `0 0 * * *` |
| `CRON_TIMEZONE` | Cron timezone | `Asia/Kolkata` |
| `MAX_LEVELS` | Referral depth | `5` |
| `LEVEL_PERCENTS` | % per level (comma-separated) | `10,5,3,2,1` |
| `DEFAULT_PLAN_NAME` | Default plan | `Standard` |
| `DEFAULT_DAILY_ROI_PERCENTAGE` | Daily ROI % | `1` |
| `DEFAULT_DURATION_DAYS` | Plan length (days) | `30` |
| `MIN_INVESTMENT` / `MAX_INVESTMENT` | Amount bounds | `100` / `1000000` |
| `ADMIN_JOB_SECRET` | Secret for `POST /api/admin/run-roi` | random string |
| `BCRYPT_SALT_ROUNDS` | Password hash rounds | `12` |
| `TREE_MAX_DEPTH` | Referral tree depth cap | `10` |

## API overview

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | No | Register (+ optional referral code) |
| POST | `/api/auth/login` | No | Login, returns JWT |
| GET | `/api/auth/me` | JWT | Current user |
| POST | `/api/investments` | JWT | Create investment (`amount` only) |
| GET | `/api/investments` | JWT | List my investments (paginated) |
| GET | `/api/dashboard/summary` | JWT | Totals + wallet cards |
| GET | `/api/dashboard/charts` | JWT | ROI series + income split |
| GET | `/api/roi/history` | JWT | ROI history (paginated) |
| GET | `/api/referrals/direct` | JWT | Level-1 referrals |
| GET | `/api/referrals/tree` | JWT | Nested referral tree |
| GET | `/api/referrals/income` | JWT | Level income history |
| POST | `/api/admin/run-roi` | `x-admin-job-secret` | Manual ROI job (ops) |
| GET | `/api/admin/test/cron-info` | JWT | Cron info (Test Lab) |
| POST | `/api/admin/test/run-roi` | JWT | Manual ROI (Test Lab) |

Postman: [postman/Nexachain.postman_collection.json](./postman/Nexachain.postman_collection.json)

### Admin ROI example

```bash
curl -X POST http://localhost:5000/api/admin/run-roi \
  -H "Content-Type: application/json" \
  -H "x-admin-job-secret: YOUR_ADMIN_JOB_SECRET" \
  -d "{\"force\": true}"
```

## Models

- **User** — profile, bcrypt password, referral code, `referredBy`, wallet + ROI/level totals, status
- **Investment** — amount, plan details, start/end, daily ROI %, Active/Completed/Cancelled
- **RoiHistory** — per investment/day credit (unique index = idempotency)
- **ReferralIncome** — beneficiary, source, level, amount, date
- **JobRun** — daily job lock per calendar day

## Business logic (assumptions)

1. Referral income is credited **after each successful daily ROI**, not on investment create.
2. Default levels: 5 at **10%, 5%, 3%, 2%, 1%** of that day’s ROI (configurable).
3. Investment plan (ROI % / duration) is **server-controlled**; clients POST `amount` only.
4. ROI day is start-of-day in `Asia/Kolkata`.
5. Cron: `0 0 * * *` in `Asia/Kolkata`.
6. Inactive uplines are skipped; walk continues to the next ancestor.
7. Investment becomes `Completed` when run date reaches `endDate`.
8. Money amounts use `Number` rounded to 2dp (`utils/money.round2`).

## Idempotency

1. Unique `{ investment, date }` on `RoiHistory`
2. Unique referral income key per investment/beneficiary/level/date
3. Unique `{ jobName, runDate }` on `JobRun` (+ stale lock recovery)
4. Wallet updates via MongoDB `$inc` only

## Security

- bcrypt passwords (`passwordHash` select:false)
- JWT on private routes
- Zod validation; strict investment body
- Helmet, CORS (`CLIENT_URL`), auth + admin rate limits
- Timing-safe admin secret compare for ops ROI endpoint
- No stack traces in production error responses

## Deploy notes

1. Host API (Render / Railway / Fly / VPS) with MongoDB Atlas (replica set recommended).
2. Set strong `JWT_SECRET` and `ADMIN_JOB_SECRET`.
3. Set `CLIENT_URL` to your frontend origin (exact match for CORS).
4. Prefer one cron owner, or trigger `npm run job:roi` from an external scheduler.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Nodemon API + cron |
| `npm start` | Production |
| `npm test` | Jest |
| `npm run seed` | Demo users + investment |
| `npm run job:roi` | Manual ROI (`--force` allowed) |

## License

MIT
