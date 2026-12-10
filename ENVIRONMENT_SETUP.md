# IntelliCall AI — Environment & Setup Guide

## 1. Prerequisites
- **Node.js:** v20+ (tested on Node v24.16.0)
- **npm:** v10+
- **MongoDB Atlas:** Cluster with database name `intelliCallDB` (and `intelliCallDB_test` for automated integration tests).

## 2. Local Setup
1. Install dependencies:
   ```powershell
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your credentials.
3. Start development server:
   ```powershell
   npm run dev
   ```
4. Verify health:
   - `GET http://localhost:5000/api/v1/health`

## 3. Environment Variables Reference

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `NODE_ENV` | No | `development` | `development`, `production`, or `test` |
| `PORT` | No | `5000` | Express server port |
| `MONGO_URI` | **Yes** | — | MongoDB Atlas SRV connection string |
| `DB_NAME` | No | `intelliCallDB` | Target MongoDB database |
| `CORS_ORIGIN` | No | `http://localhost:3000` | Comma-separated allowed frontend origins |
| `JWT_SECRET` | **Yes** (min 16 chars) | — | Signing secret for JWT access tokens |
| `JWT_EXPIRES_IN` | No | `1d` | JWT lifetime |
| `BOOTSTRAP_ADMIN_KEY` | For bootstrap | — | One-time secret header/body key for first `SUPER_ADMIN` |
| `RESET_TOKEN_EXPIRES_MINUTES` | No | `15` | Password reset token TTL |
| `TELEPHONY_PROVIDER` | No | `mock` | `mock` (free dev/test) or `exotel` |
| `EXOTEL_API_KEY` | When `exotel` | — | Exotel API key |
| `EXOTEL_API_TOKEN` | When `exotel` | — | Exotel API token |
| `EXOTEL_ACCOUNT_SID` | When `exotel` | — | Exotel Account SID |
| `EXOTEL_CALLER_ID` | When `exotel` | — | Exotel ExoPhone / virtual number |
| `EXOTEL_BASE_URL` | No | `https://api.exotel.com` | Exotel API base URL |
| `EXOTEL_WEBHOOK_SECRET` | When `exotel` | — | Secret/HMAC key for verifying Exotel callbacks |
| `STORAGE_PROVIDER` | No | `local-ref` | Recording storage adapter reference |
| `RECORDING_RETENTION_DAYS` | No | `90` | Days before recording references expire |
| `AI_PROVIDER` | Optional | `""` | Enable AI conversation intelligence (e.g., `openai`) |
| `AI_API_KEY` | Optional | `""` | Backend-only AI API key (disabled if empty) |
| `AI_BASE_URL` | No | `https://api.openai.com/v1` | OpenAI-compatible API endpoint |
| `AI_MODEL` | No | `gpt-4o-mini` | Chat/analysis model |
| `EMAIL_PROVIDER` | Optional | `""` | Optional email transport (`smtp`) |
| `ENABLE_DEV_JOB_SCHEDULER` | No | `false` | Opt-in in-process scheduler (`true` to enable) |

## 4. MongoDB Atlas Setup Checklist
1. Create a database user with `readWriteAnyDatabase` or scoped privileges on `intelliCallDB` & `intelliCallDB_test`.
2. In **MongoDB Atlas → Network Access**, whitelist your server/developer IP address and confirm outbound TCP port `27017` is open.
3. Note: `src/config/db.js` includes a DNS fallback (`8.8.8.8`, `1.1.1.1`) for Windows machines where Node's local `127.0.0.1` resolver refuses `mongodb+srv://` SRV queries.

## 5. Test Commands
- Syntax check: `Get-ChildItem -Recurse -Path src -Filter "*.js" | ForEach-Object { node --check $_.FullName }`
- Offline unit tests (no DB required): `npm run test:unit`
- Live Atlas integration tests (uses `intelliCallDB_test`): `npm run test:integration`
- Full test suite: `npm test`
