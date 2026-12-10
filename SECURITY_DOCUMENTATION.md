# IntelliCall AI — Security Documentation

## 1. Authentication & Session Security
- **Password Hashing:** `bcrypt` (12 salt rounds); `passwordHash` has `select: false` and is stripped in `toJSON`, `toObject`, and `sanitizeUser`.
- **JWT Revocation:** JWTs include `tokenVersion`; logout, password change, password reset, role change, and account deactivation increment `tokenVersion`, immediately invalidating active tokens.
- **Password Reset:** Tokens are 32-byte cryptographically random values stored hashed via SHA-256 (`resetPasswordTokenHash`) with a 15-minute expiry and are never returned in HTTP responses.
- **Privilege Escalation Prevention:** Public `POST /api/v1/auth/register` rejects `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`, and any self-supplied `organizationId` / `branchId`. First `SUPER_ADMIN` requires `BOOTSTRAP_ADMIN_KEY` and works only once.

## 2. Multi-Tenant & Role Isolation
- Every business record carries `organizationId` (and `branchId` where branch-scoped), derived strictly from the authenticated user's DB record (`req.user`), never trusted blindly from client payloads.
- Role scopes (`SUPER_ADMIN` -> org-wide; `BRANCH_MANAGER` -> assigned branch; `TEAM_LEADER` -> assigned branch and own team when `teamId` is assigned; `TELECALLER` -> assigned records; `EMPLOYEE` -> own tasks/notifications).

## 3. API, File & Webhook Hardening
- **Headers & CORS:** `helmet()`, strict `CORS_ORIGIN` allowlist, `1mb` JSON body limit, `trust proxy` enabled for accurate IP rate limiting.
- **Rate Limiting:** `express-rate-limit` on `/auth/login`, `/auth/register`, `/auth/bootstrap-super-admin`, `/auth/forgot-password`, `/auth/reset-password`, and `/telephony/webhooks/*` (`webhookRateLimiter`: 120 requests/minute).
- **CSV Upload & Export Security:** `multer` restricts CSV imports to memory storage, max 2 MB, `.csv` extension + MIME check; CSV exports escape `=`, `+`, `-`, `@`, `\t`, `\r` prefixes to block spreadsheet formula injection.
- **Webhook Authenticity & Validation:** All telephony webhooks enforce Zod payload/provider validation (`statusWebhookValidator`, `incomingWebhookValidator`). Exotel webhooks verify `x-exotel-webhook-secret` or HMAC-SHA256 `x-exotel-signature` over `req.rawBody` using `crypto.timingSafeEqual`. Mock webhooks are blocked in `production` and verify `x-mock-webhook-secret` via `crypto.timingSafeEqual` when `MOCK_WEBHOOK_SECRET` is configured. Incoming `branchCode` routing requires `organizationCode` to prevent cross-tenant collisions.
- **Immutable Audit Logs:** `AuditLog` pre-hooks reject all updates/deletions, and `redactSensitiveMetadata` masks `password`, `secret`, `token`, `apiKey`, `authorization`, `recordingUrl`, and `storageRef`.
