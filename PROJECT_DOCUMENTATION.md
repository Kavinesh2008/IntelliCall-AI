# IntelliCall AI – Enterprise Telecalling ERP & CRM Backend Documentation

> **Status:** Phase 1 Complete (Architecture Inspection & Planning)  
> **Database:** MongoDB Atlas (`intelliCallDB`) via Mongoose ODM  
> **Runtime:** Node.js (ES Modules) + Express.js  

---

## 1. Existing Project Architecture Analysis

### 1.1 Directory & File Inventory (Inspected)
- `package.json`: ES Modules (`"type": "module"`), entry point `src/server.js`, scripts `start` and `dev` (`node --watch src/server.js`). Installed dependencies: `express`, `mongoose`, `dotenv`, `cors`, `helmet`, `morgan`.
- `.env.example` & `.gitignore`: Documents `NODE_ENV`, `PORT`, `MONGO_URI`, `DB_NAME=intelliCallDB`, `CORS_ORIGIN`. Excludes `.env` and `node_modules/`.
- `src/config/env.js`: Loads `dotenv`, parses `CORS_ORIGIN` into an array, exposes `env` object and `validateEnv()` (currently validates `MONGO_URI`).
- `src/config/db.js`: Connects to MongoDB Atlas via Mongoose (`strictQuery: true`, `dbName: env.dbName`, pool sizes `min: 2, max: 20`), registers connection lifecycle listeners (`connected`, `error`, `disconnected`), and exports `connectDB()`, `disconnectDB()`, and `getDBStatus()`.
- `src/constants/httpStatus.js`: Frozen `HTTP_STATUS` enum (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `503`).
- `src/utils/ApiError.js`: Operational error class extending `Error` with `statusCode`, `errors`, `isOperational`, and stack capture.
- `src/utils/ApiResponse.js`: Standardized response wrapper `{ success, statusCode, message, data, meta? }`.
- `src/utils/asyncHandler.js`: Promise wrapper forwarding async route errors to Express `next()`.
- `src/middlewares/notFound.middleware.js`: Generates `404` `ApiError` for unmatched routes.
- `src/middlewares/error.middleware.js`: Normalizes `ApiError`, malformed JSON `SyntaxError`, Mongoose `ValidationError` (`400`), `CastError` (`400`), MongoDB `11000` duplicate key (`409`), `JsonWebTokenError` / `TokenExpiredError` (`401`), and hides stack traces + internal messages in production.
- `src/routes/health.routes.js` & `src/routes/index.js`: Mounts `GET /api/v1/health` returning `200` when DB `readyState === 1` and `503` otherwise.
- `src/app.js` & `src/server.js`: Configures `helmet`, `cors`, `morgan` (disabled when `NODE_ENV === 'test'`), JSON/urlencoded body parsers (`1mb` limit), `/` metadata route, `/api/v1` router, and graceful shutdown (`SIGINT`, `SIGTERM`, `unhandledRejection`, `uncaughtException`).

### 1.2 Architectural Observations
- **MVC + Service Layer readiness:** Base error, response, config, and routing primitives are in place.
- **Path conventions already on disk:** Error/404 middlewares live under `src/middlewares/` (plural) and status constants under `src/constants/httpStatus.js`. Future modules will follow these exact existing paths (`src/middlewares/`, `src/constants/`, `src/models/`, `src/controllers/`, `src/services/`, `src/routes/`, `src/validators/`, `src/jobs/`).

---

## 2. Missing Components

1. **Application Layer Directories:** `src/models/`, `src/controllers/`, `src/services/` (`telephony/`, `conversation/`, `leadAllocation/`, `analytics/`), `src/validators/`, `src/jobs/`, and `tests/`.
2. **Environment Variables:** `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_SECRET` (if refresh/session revocation used), `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN`, `EXOTEL_ACCOUNT_SID`, `EXOTEL_CALLER_ID`, `EXOTEL_BASE_URL`, `EXOTEL_WEBHOOK_SECRET`, `TELEPHONY_PROVIDER` (`exotel` | `mock`), AI speech-to-text/LLM credentials (optional/disabled when absent), and `RECORDING_RETENTION_DAYS`.
3. **Dependencies (to add only when needed per phase):**
   - Phase 2: `bcrypt`, `jsonwebtoken`, `express-rate-limit` (and optionally `zod` or `joi` for strict schema validation, or clean zero-bloat validator utilities — `zod` is lightweight and ideal for enterprise validation).
   - Phase 7/8/17: CSV parsing/export (`csv-parse` / `csv-stringify` or streaming CSV helper).
   - Phase 10/12: HTTP client (`axios` or Node 24 native `fetch`), `multer` (for safe file/CSV uploads with strict size & MIME checks).
   - Testing: Node 24 built-in `node --test` + `mongodb-memory-server` or dedicated test DB + `supertest`.
4. **Security & Operational Middlewares:** JWT authentication guard, token revocation/tokenVersion check, RBAC (`authorizeRoles`), tenant scope guards (`enforceOrganizationScope`, `enforceBranchScope`), rate limiters (login, forgot-password, webhooks), request validation middleware, and Exotel webhook signature/auth verification.
5. **14 Core Domain Collections & 17 Feature Modules:** Auth, Organizations, Branches, Users/Employees, Teams, Customers, Leads, Intelligent Lead Distribution, Calling/Exotel, Follow-ups/Tasks, AI Conversation Intelligence, Smart Customer Memory, Employee Performance Analytics, Predictive Lead Intelligence, Notifications, Reports/BI, and Audit Logs.

---

## 3. Complete Database Relationship Plan (`intelliCallDB`)

All domain collections reference `organizations._id` for strict multi-tenant isolation, and branch-scoped collections reference `branches._id`.

```
organizations (1) ──< branches (N)
organizations (1) ──< users (N) >── (0..1) branches
branches (1)      ──< teams (N) >── (1) users (teamLeaderId)
teams (1)         ──< users (N, teamId)
branches (1)      ──< customers (N) >── (0..1) users (assignedTo)
customers (1)     ──< leads (N) >── (0..1) users (assignedTo)
leads (1)         ──< leadAssignments (N) >── users (assignedTo, assignedBy)
leads (1)         ──< calls (N) >── users (callerId), customers (customerId)
calls (1)         ──< callAnalyses (0..1)
leads/calls       ──< followUps (N) >── users (assignedTo), customers
leads/users       ──< tasks (N)
users (1)         ──< notifications (N)
organizations/branches/users ──< performanceSnapshots (N)
organizations/branches/users ──< auditLogs (N)
```

### Core Collections Summary
| Collection | Key Fields & References | Key Indexes |
|---|---|---|
| `organizations` | `name`, `code` (unique), `contactEmail`, `contactPhone`, `address`, `status`, `settings` (recording enabled, retention, working hours, escalation rules) | `{ code: 1 }`, `{ status: 1 }` |
| `branches` | `organizationId` (ref), `name`, `code`, `address`, `phone`, `managerId` (ref `User`), `status` (`ACTIVE`/`INACTIVE`) | `{ organizationId: 1, code: 1 }` (unique), `{ organizationId: 1, managerId: 1 }` |
| `users` | `employeeId`, `fullName`, `email` (unique), `passwordHash` (`select: false`), `phone`, `role` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`, `TELECALLER`, `EMPLOYEE`), `organizationId`, `branchId`, `teamId`, `designation`, `joiningDate`, `status` (`ACTIVE`/`INACTIVE`/`SUSPENDED`), `availabilityStatus`, `expertise`, `languages`, `activeLeadCount`, `tokenVersion`, `lastLoginAt`, `passwordChangedAt`, `resetPasswordTokenHash`, `resetPasswordExpiresAt` | `{ email: 1 }` (unique), `{ organizationId: 1, employeeId: 1 }` (unique), `{ organizationId: 1, branchId: 1, role: 1 }`, `{ teamId: 1 }` |
| `teams` | `organizationId`, `branchId`, `name`, `code`, `teamLeaderId` (ref `User`), `status` | `{ organizationId: 1, branchId: 1, name: 1 }` (unique), `{ teamLeaderId: 1 }` |
| `customers` | `customerCode`, `organizationId`, `branchId`, `assignedTo` (ref `User`), `fullName`, `phone`, `normalizedPhone`, `email`, `address`, `city`, `source`, `status`, `preferences`, `notes`, `potentialDuplicateOf`, `statusHistory` | `{ organizationId: 1, normalizedPhone: 1 }`, `{ organizationId: 1, branchId: 1, assignedTo: 1 }`, text index on `fullName`, `email`, `phone` |
| `leads` | `leadCode`, `organizationId`, `branchId`, `customerId` (ref `Customer`), `title`, `source`, `category`, `priority`, `priorityScore`, `priorityExplanation`, `status` (`NEW`..`LOST`), `assignedTo` (ref `User`), `lastContactedAt`, `nextFollowUpAt`, `convertedAt` | `{ organizationId: 1, branchId: 1, status: 1 }`, `{ assignedTo: 1, status: 1 }`, `{ nextFollowUpAt: 1 }` |
| `leadAssignments` | `organizationId`, `branchId`, `leadId`, `previousAssigneeId`, `assignedTo`, `assignedBy`, `mode` (`AUTO`/`MANUAL`/`REBALANCE`), `reason`, `explanation` (rule breakdown), `assignedAt` | `{ leadId: 1, assignedAt: -1 }`, `{ organizationId: 1, assignedTo: 1 }` |
| `calls` | `organizationId`, `branchId`, `leadId`, `customerId`, `callerId` (ref `User`), `direction` (`OUTBOUND`/`INBOUND`), `provider` (`EXOTEL`/`MOCK`), `providerCallSid` (unique sparse), `fromNumber`, `toNumber`, `status` (`INITIATED`..`CANCELLED`), `outcome`, `durationSeconds`, `startedAt`, `endedAt`, `recording` (`enabled`, `status`, `providerRecordingSid`, `storageRef`, `durationSeconds`, `expiresAt`), `notes`, `webhookEvents` (idempotency log) | `{ providerCallSid: 1 }` (unique sparse), `{ organizationId: 1, branchId: 1, createdAt: -1 }`, `{ callerId: 1, status: 1 }`, `{ customerId: 1, createdAt: -1 }` |
| `callAnalyses` | `organizationId`, `branchId`, `callId` (unique ref `Call`), `customerId`, `leadId`, `status` (`PENDING`/`PROCESSING`/`COMPLETED`/`FAILED`), `provider`, `transcript`, `summary`, `requirements`, `objections`, `promisedActions`, `extractedCallbackDate`, `sentiment`, `nextRecommendedAction`, `retryCount`, `lastError` | `{ callId: 1 }` (unique), `{ organizationId: 1, status: 1 }`, `{ customerId: 1, createdAt: -1 }` |
| `followUps` | `organizationId`, `branchId`, `leadId`, `customerId`, `callId`, `assignedTo`, `createdBy`, `scheduledAt`, `completedAt`, `status` (`PENDING`/`COMPLETED`/`RESCHEDULED`/`OVERDUE`/`CANCELLED`), `notes`, `escalatedTo`, `dedupeKey` (unique sparse for webhook idempotency) | `{ assignedTo: 1, status: 1, scheduledAt: 1 }`, `{ dedupeKey: 1 }` (unique sparse) |
| `tasks` | `organizationId`, `branchId`, `assignedTo`, `createdBy`, `relatedLeadId`, `relatedCustomerId`, `title`, `description`, `priority`, `dueDate`, `status`, `completedAt` | `{ organizationId: 1, assignedTo: 1, status: 1, dueDate: 1 }` |
| `notifications` | `organizationId`, `branchId`, `recipientId`, `type`, `title`, `message`, `entityType`, `entityId`, `isRead`, `readAt`, `isArchived`, `expiresAt` | `{ recipientId: 1, isRead: 1, createdAt: -1 }`, `{ expiresAt: 1 }` (TTL optional) |
| `performanceSnapshots` | `organizationId`, `branchId`, `teamId`, `userId`, `periodType` (`DAILY`/`WEEKLY`/`MONTHLY`), `periodStart`, `periodEnd`, `metrics` (calls, talk time, leads, followUps, conversions) | `{ organizationId: 1, userId: 1, periodType: 1, periodStart: 1 }` (unique) |
| `auditLogs` | `organizationId`, `branchId`, `actorId`, `actorRole`, `action`, `entityType`, `entityId`, `metadata` (sanitized), `ipAddress`, `userAgent`, `createdAt` | `{ organizationId: 1, createdAt: -1 }`, `{ entityType: 1, entityId: 1 }`, `{ actorId: 1 }` |

---

## 4. API Module Plan (`/api/v1`)

| Prefix | Module | Primary Responsibilities |
|---|---|---|
| `/api/v1/health` | Health | Service & MongoDB connection probe (existing) |
| `/api/v1/auth` | Auth & RBAC | Register (bootstrap/safe), login, logout (tokenVersion bump), `me`, change password, forgot/reset password, account status |
| `/api/v1/organizations` | Organizations | Create/view/update org, settings, status, org-wide stats |
| `/api/v1/branches` | Branches | Branch CRUD, activate/deactivate, assign manager, branch employees/customers/leads/calls, branch stats & comparison |
| `/api/v1/users` | Employees | Employee CRUD, assign branch/team, role changes, soft deactivation, availability, workload & call stats |
| `/api/v1/teams` | Teams | Team CRUD, assign team leader, add/remove/reassign members, team workload & performance |
| `/api/v1/customers` | Customer CRM | Customer CRUD, search/filter/paginate, CSV import/export, duplicate review, interaction history, notes |
| `/api/v1/leads` | Lead Management | Lead CRUD, search/filter, CSV import, status transitions, timeline, convert, neglected/overdue views |
| `/api/v1/assignments` | Lead Distribution | Auto-allocate, manual assign/reassign, rebalance unassigned, eligibility check, allocation explanations & history |
| `/api/v1/calls` | Calling & Exotel | Initiate outbound call, Exotel status & incoming webhooks, call history, sync status, secure recording proxy/metadata |
| `/api/v1/followups` | Follow-ups & Outcomes | Submit call outcome, schedule/complete/reschedule follow-ups, pending/overdue lists, escalations |
| `/api/v1/tasks` | Tasks | Operational task CRUD and employee task tracking |
| `/api/v1/conversations` | AI Intelligence & Customer Memory | Trigger/retry call analysis, view transcript/summary/sentiment, pre-call customer memory briefing |
| `/api/v1/analytics` | Performance & Predictive Lead Intel | Personal/team/branch/org dashboards, explainable lead priority scoring |
| `/api/v1/notifications` | Notifications | List/filter notifications, unread count, mark read/all read, archive/delete |
| `/api/v1/reports` | Reports & BI | Aggregated operational reports with multi-dimensional filters & authorized CSV export |
| `/api/v1/audit-logs` | Audit & Security | Immutable audit log query & filtering for `SUPER_ADMIN` / authorized `BRANCH_MANAGER` |

---

## 5. Development Dependency Map

```
Phase 1 (Foundation Inspection)
  └─> Phase 2 (Auth & RBAC)
        └─> Phase 3 (Organizations)
              └─> Phase 4 (Branches)
                    └─> Phase 5 (Employees/Users)
                          └─> Phase 6 (Teams)
                                └─> Phase 7 (Customer CRM)
                                      └─> Phase 8 (Leads)
                                            ├─> Phase 9 (Lead Distribution)
                                            └─> Phase 10 (Calling & Exotel)
                                                  ├─> Phase 11 (Outcomes & Follow-ups)
                                                  │     └─> Phase 13 (Smart Customer Memory)
                                                  └─> Phase 12 (AI Conversation Intel)
                                                        └─> Phase 13 (Smart Customer Memory)
        [Phases 8, 10, 11] ──> Phase 14 (Employee Performance Analytics)
        [Phases 7, 8, 10, 11] ──> Phase 15 (Predictive Lead Intelligence)
        [Phases 5, 8, 9, 10, 11, 12] ──> Phase 16 (Notifications)
        [Phases 3–15] ──> Phase 17 (Reports & BI)
        [All Modules] ──> Phase 18 (Audit Logs & Security Hardening)
              └─> Phase 19 (Full Integration Testing & Final Docs)
```

---

## 6. Potential Security Issues & Mitigations

1. **Privilege Escalation via Registration/Profile Update:** Public signup must ignore or reject privileged roles (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`). Only authenticated `SUPER_ADMIN` (or `BRANCH_MANAGER` within branch boundaries) can provision staff roles.
2. **Cross-Tenant / Cross-Branch IDOR:** Never trust `organizationId` or `branchId` from `req.body`, `req.query`, or `req.params`. Derive tenant/branch scope from `req.user` (verified from DB on every request) and enforce scoped filters on every query.
3. **JWT Revocation & Password Reset Leaks:** `logout`, `changePassword`, `resetPassword`, and `deactivate` must invalidate active JWTs using a `tokenVersion` + `passwordChangedAt` check. Forgot-password tokens must be cryptographically random, stored hashed (SHA-256), short-lived, and never leaked in API responses in production.
4. **Morgan & Error Logging Leaks:** Ensure `Authorization` headers, passwords, Exotel tokens, and signed recording URLs are never logged or echoed in error payloads.
5. **Telephony Webhook Spoofing & Replay:** Verify Exotel callback authenticity using configured webhook secrets/signatures, enforce idempotency keys (`CallSid` + event state ordering), and prevent out-of-order status regressions.
6. **Recording Exposure:** Store only Exotel/provider recording metadata references—never audio binaries in MongoDB or permanent public links. Proxy/authorize every recording retrieval against org/branch/ownership rules.
7. **CSV Injection & Oversized Uploads:** Sanitize CSV cell values (`=`, `+`, `-`, `@` prefix formula injection) on export and enforce strict MIME type, extension, and file size limits on import.
8. **Brute-Force & Abuse:** Apply `express-rate-limit` on `/auth/login`, `/auth/forgot-password`, `/auth/reset-password`, and webhook endpoints.

---

## 7. Recommended Implementation Sequence

Follow the 19-phase dependency sequence strictly:
- **Phases 1–6:** Core identity, multi-tenancy (`Organization` → `Branch` → `User` → `Team`).
- **Phases 7–11:** Core CRM & Telephony pipeline (`Customer` → `Lead` → `Distribution` → `Exotel Calls` → `Outcomes & Follow-ups`).
- **Phases 12–16:** Intelligence & engagement (`AI Conversation Intel` → `Smart Customer Memory` → `Performance Analytics` → `Predictive Lead Intel` → `Notifications`).
- **Phases 17–19:** Enterprise reporting, immutable audit logging & security hardening, and end-to-end integration tests.


---

## Phase 2: Authentication and Authorization (Completed)

### 2.1 Purpose
Provides secure identity management, JWT access-token authentication, `tokenVersion`-based session revocation, bcrypt password hashing, self-service password reset, account activation/deactivation, and reusable RBAC + multi-tenant (`organizationId` / `branchId`) isolation middlewares.

### 2.2 Environment Variables Added
| Variable | Required | Default | Description |
|---|---|---|---|
| `JWT_SECRET` | Yes (min 16 chars) | — | Secret key for signing/verifying JWT access tokens |
| `JWT_EXPIRES_IN` | No | `1d` | JWT expiration window |
| `BOOTSTRAP_ADMIN_KEY` | For bootstrap only | — | One-time secret required to create the first `SUPER_ADMIN` |
| `RESET_TOKEN_EXPIRES_MINUTES` | No | `15` | Expiration window for password reset tokens |

### 2.3 User Model (`src/models/User.model.js`)
- **Fields:** `employeeId`, `fullName`, `email` (unique, lowercase), `passwordHash` (`select: false`, bcrypt 12 rounds), `phone`, `role` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`, `TELECALLER`, `EMPLOYEE`), `organizationId` (ref `Organization`), `branchId` (ref `Branch`), `teamId` (ref `Team`), `designation`, `status` (`ACTIVE`, `INACTIVE`, `SUSPENDED`), `tokenVersion` (default `0`), `lastLoginAt`, `passwordChangedAt`, `resetPasswordTokenHash` (`select: false`), `resetPasswordExpiresAt` (`select: false`).
- **Indexes:**
  - `{ email: 1 }` (unique)
  - `{ organizationId: 1, employeeId: 1 }` (unique partial index where `employeeId` is string)
  - `{ organizationId: 1, branchId: 1, role: 1 }`
  - `{ organizationId: 1, status: 1 }`
- **Security Guarantees:** `toJSON` and `toObject` strip `passwordHash`, `resetPasswordTokenHash`, `resetPasswordExpiresAt`, and `__v`.

### 2.4 Middlewares (`src/middlewares/`)
- `authenticate` (`src/middlewares/auth.middleware.js`): Verifies Bearer JWT, checks DB `status === ACTIVE`, verifies `decoded.tokenVersion === user.tokenVersion`, and rejects tokens issued before `passwordChangedAt`.
- `authorizeRoles(...roles)`: Enforces role-based permissions.
- `enforceOrganizationScope()`: Blocks cross-organization access when target `organizationId` differs from `req.user.organizationId`.
- `enforceBranchScope()`: Allows `SUPER_ADMIN` across branches in their own organization; restricts all other roles to their assigned `branchId`.
- `buildTenantFilter(user, requestedBranchId)`: Helper for downstream services to build tenant/branch-scoped MongoDB queries.
- `validate(schemas)` (`src/middlewares/validate.middleware.js`): Zod validation for `params`, `query`, and `body`.
- `loginRateLimiter`, `passwordResetRateLimiter` (`src/middlewares/rateLimit.middleware.js`): Brute-force protection (skipped in `NODE_ENV=test`).

### 2.5 API Endpoints (`/api/v1/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/bootstrap-super-admin` | Public + `x-bootstrap-key` (one-time) | Creates the initial `SUPER_ADMIN` when zero exist |
| `POST` | `/api/v1/auth/register` | Public | Registers non-privileged user (`EMPLOYEE` / `TELECALLER` only) |
| `POST` | `/api/v1/auth/login` | Public | Authenticates email/password, updates `lastLoginAt`, returns JWT |
| `POST` | `/api/v1/auth/logout` | Authenticated | Increments `tokenVersion` to revoke active JWTs |
| `GET` | `/api/v1/auth/me` | Authenticated | Returns sanitized current user profile |
| `PATCH` | `/api/v1/auth/change-password` | Authenticated | Changes password, revokes prior tokens, returns fresh JWT |
| `POST` | `/api/v1/auth/forgot-password` | Public | Generates hashed reset token (never exposed in HTTP response) |
| `POST` | `/api/v1/auth/reset-password` | Public | Validates reset token, updates password, revokes prior tokens |
| `PATCH` | `/api/v1/auth/users/:userId/status` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Activates/deactivates/suspends user within org/branch scope |

### 2.6 Postman Testing Examples

#### 1) Bootstrap First Super Admin (`POST /api/v1/auth/bootstrap-super-admin`)
- Header: `x-bootstrap-key: <BOOTSTRAP_ADMIN_KEY>`
- Body:
```json
{
  "fullName": "Kavinesh M",
  "email": "superadmin@intellicall.ai",
  "password": "Password123",
  "phone": "+919876543210"
}
```
- Expected (`201 Created`): `{ "success": true, "statusCode": 201, "data": { "user": { "role": "SUPER_ADMIN", ... }, "accessToken": "<jwt>" } }`

#### 2) Public Register (`POST /api/v1/auth/register`)
```json
{
  "fullName": "Priya Sharma",
  "email": "priya@intellicall.ai",
  "password": "Password123",
  "role": "TELECALLER"
}
```
- Sending `"role": "SUPER_ADMIN"` or `"organizationId"` returns `403 Forbidden`.

#### 3) Login (`POST /api/v1/auth/login`)
```json
{
  "email": "priya@intellicall.ai",
  "password": "Password123"
}
```

#### 4) Get Current User (`GET /api/v1/auth/me`)
- Header: `Authorization: Bearer <accessToken>`

#### 5) Logout (`POST /api/v1/auth/logout`)
- Header: `Authorization: Bearer <accessToken>`
- Subsequent `GET /api/v1/auth/me` with the same token returns `401 Unauthorized`.

#### 6) Change Password (`PATCH /api/v1/auth/change-password`)
- Header: `Authorization: Bearer <accessToken>`
```json
{
  "currentPassword": "Password123",
  "newPassword": "NewPassword456"
}
```

#### 7) Update Account Status (`PATCH /api/v1/auth/users/:userId/status`)
- Header: `Authorization: Bearer <superAdminOrBranchManagerToken>`
```json
{
  "status": "INACTIVE"
}
```


---

## Phase 3: Organization Management (Implemented — Integration Tests Pending Atlas Access)

### 3.1 Purpose
Provides multi-tenant organization creation, profile management, settings/working-hours/recording-policy configuration, subscription and quota limits, status management (`ACTIVE`, `INACTIVE`, `SUSPENDED`), organization-level analytics, and protection against permanently deleting organizations that hold users or business records.

### 3.2 Organization Model (`src/models/Organization.model.js`)
- **Fields:** `name`, `code` (unique uppercase), `industry`, `contactEmail`, `contactPhone`, `website`, `address` (`street`, `city`, `state`, `country`, `postalCode`), `status` (`ACTIVE`, `INACTIVE`, `SUSPENDED`), `settings` (`defaultTimezone`, `workingDays`, `workingHours`, `callRecordingEnabled`, `recordingRetentionDays`, `allowAutoLeadAssignment`, `defaultMaxLeadsPerTelecaller`), `subscription` (`plan`, `status`, `billingCycle`, `startsAt`, `endsAt`), `limits` (`maxBranches`, `maxEmployees`, `maxTeams`, `maxMonthlyCalls`), `createdBy`, `updatedBy`.
- **Indexes:** `{ code: 1 }` (unique), `{ status: 1, industry: 1 }`, `{ name: 1 }`, `{ createdAt: -1 }`.

### 3.3 Shared Utilities Added
- `src/utils/dbTransaction.js`: `withTransactionIfSupported(work)` wraps multi-document writes in Mongoose transactions on replica sets (Atlas) and falls back gracefully on standalone instances.
- `src/utils/pagination.js`: `parsePagination`, `buildPaginationMeta`, `escapeRegex`.
- `src/constants/organization.js`: Organization, subscription, billing cycle, and weekday enums.

### 3.4 API Endpoints (`/api/v1/organizations` — `SUPER_ADMIN` only)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/organizations` | Creates an organization, links unassigned `SUPER_ADMIN.organizationId` transactionally, returns refreshed JWT |
| `GET` | `/api/v1/organizations` | Lists tenant-scoped organizations with search, status/industry filters, sorting, and pagination |
| `GET` | `/api/v1/organizations/current` | Retrieves the organization linked to the authenticated `SUPER_ADMIN` |
| `GET` | `/api/v1/organizations/:organizationId` | Retrieves organization details (enforces same-org isolation) |
| `PATCH` | `/api/v1/organizations/:organizationId` | Updates profile, address, subscription, and limits |
| `PATCH` | `/api/v1/organizations/:organizationId/settings` | Updates operational settings and working hours |
| `PATCH` | `/api/v1/organizations/:organizationId/status` | Activates, deactivates, or suspends the organization |
| `GET` | `/api/v1/organizations/:organizationId/analytics` | Aggregates real user/role counts and limit utilization |
| `DELETE` | `/api/v1/organizations/:organizationId` | Refuses deletion (`409`) if linked users or business records exist |

### 3.5 Postman Testing Examples

#### 1) Create Organization (`POST /api/v1/organizations`)
- Header: `Authorization: Bearer <superAdminJwt>`
```json
{
  "name": "IntelliCall Enterprise",
  "code": "IC_ENT",
  "industry": "FINTECH",
  "contactEmail": "ops@intellicall.ai",
  "contactPhone": "+919876543210",
  "address": {
    "city": "Bengaluru",
    "country": "India"
  }
}
```
- Expected (`201 Created`): Returns `organization`, updated `user` with `organizationId`, and refreshed `accessToken`.

#### 2) Update Settings (`PATCH /api/v1/organizations/:organizationId/settings`)
```json
{
  "callRecordingEnabled": true,
  "recordingRetentionDays": 180,
  "workingHours": { "start": "09:30", "end": "18:30" }
}
```

#### 3) Organization Analytics (`GET /api/v1/organizations/:organizationId/analytics`)
- Expected (`200 OK`): Real aggregated `counts` (`totalUsers`, `activeUsers`, `usersByRole`, etc.) and `utilization`.


---

## Phase 4: Branch Management (Implemented — Integration Tests Pending Atlas Access)

### 4.1 Purpose
Provides multi-branch management scoped strictly within each organization: branch creation respecting `Organization.limits.maxBranches`, profile and address management, `BRANCH_MANAGER` assignment, branch timezone/working-hours/settings, status activation/deactivation, branch overview metrics, and safe deletion guards.

### 4.2 Branch Model (`src/models/Branch.model.js`)
- **Fields:** `organizationId` (ref `Organization`, req), `name`, `code` (uppercase, unique per `organizationId`), `email`, `phone`, `address` (`street`, `city`, `state`, `country`, `postalCode`), `managerId` (ref `User`), `timezone`, `workingDays`, `workingHours`, `settings` (`callRecordingEnabled`, `allowAutoLeadAssignment`, `maxLeadsPerTelecaller`), `status` (`ACTIVE`, `INACTIVE`), `createdBy`, `updatedBy`.
- **Indexes:** `{ organizationId: 1, code: 1 }` (unique), `{ organizationId: 1, status: 1 }`, `{ organizationId: 1, managerId: 1 }`, `{ organizationId: 1, name: 1 }`.

### 4.3 API Endpoints (`/api/v1/branches`)
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| `POST` | `/api/v1/branches` | `SUPER_ADMIN` | Creates a branch within the org (checks active org & `maxBranches` limit) |
| `GET` | `/api/v1/branches` | Authenticated (org-scoped) | Lists org branches (`SUPER_ADMIN`) or own assigned branch (others) |
| `GET` | `/api/v1/branches/:branchId` | Authenticated (org & branch-scoped) | Views branch details |
| `PATCH` | `/api/v1/branches/:branchId` | `SUPER_ADMIN` | Updates branch profile, address, hours, settings |
| `PATCH` | `/api/v1/branches/:branchId/settings` | `SUPER_ADMIN`, `BRANCH_MANAGER` (own branch) | Updates branch timezone, working hours, and operational settings |
| `PATCH` | `/api/v1/branches/:branchId/status` | `SUPER_ADMIN` | Activates or deactivates branch |
| `PATCH` | `/api/v1/branches/:branchId/manager` | `SUPER_ADMIN` | Assigns/unassigns a `BRANCH_MANAGER` from the same org |
| `GET` | `/api/v1/branches/:branchId/overview` | `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` (own branch) | Real employee/role/downstream entity counts |
| `DELETE` | `/api/v1/branches/:branchId` | `SUPER_ADMIN` | Blocks deletion (`409`) if linked users or records exist |

### 4.4 Postman Testing Examples

#### 1) Create Branch (`POST /api/v1/branches`)
- Header: `Authorization: Bearer <superAdminJwt>`
```json
{
  "name": "Bengaluru Hub",
  "code": "BLR_01",
  "email": "blr@intellicall.ai",
  "phone": "+918011112222",
  "address": { "city": "Bengaluru", "state": "Karnataka", "country": "India" },
  "timezone": "Asia/Kolkata",
  "workingHours": { "start": "09:30", "end": "18:30" }
}
```

#### 2) Assign Branch Manager (`PATCH /api/v1/branches/:branchId/manager`)
```json
{
  "managerId": "<branchManagerUserId>"
}
```

#### 3) Update Branch Settings (`PATCH /api/v1/branches/:branchId/settings`)
```json
{
  "workingHours": { "start": "10:00", "end": "19:00" },
  "settings": { "allowAutoLeadAssignment": true, "maxLeadsPerTelecaller": 40 }
}
```


---

## Phase 5: Employee Management (Implemented — Integration Tests Pending Atlas Access)

### 5.1 Purpose
Provides enterprise employee onboarding and lifecycle management under organization and branch boundaries: employee creation, profile updates, directory search/filtering/pagination, branch assignment, team assignment (validated once Phase 6 `Team` exists), guarded role transitions, soft deactivation/suspension, work-status tracking, and real workload/call stats.

### 5.2 User Model Extensions (`src/models/User.model.js`)
- Added fields: `joiningDate`, `workStatus` (`AVAILABLE`, `BUSY`, `ON_CALL`, `ON_BREAK`, `OFFLINE`, `ON_LEAVE`), `isAvailableForLeads`, `maxLeadCapacity`, `activeLeadCount`, `skills`, `languages`, `createdBy`, `updatedBy`.
- Constants added in `src/constants/employee.js`.

### 5.3 API Endpoints (`/api/v1/employees`)
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| `POST` | `/api/v1/employees` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Creates employee within org/branch limits & role hierarchy |
| `GET` | `/api/v1/employees` | `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` | Paginated search & filtering scoped by org/branch/team |
| `GET` | `/api/v1/employees/:employeeId` | Scoped (or self) | Retrieves sanitized employee profile |
| `PATCH` | `/api/v1/employees/:employeeId` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Updates profile, skills, languages, capacity |
| `PATCH` | `/api/v1/employees/:employeeId/branch` | `SUPER_ADMIN` | Reassigns employee to an active branch in same org |
| `PATCH` | `/api/v1/employees/:employeeId/team` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Assigns/unassigns team (validates `Team` when active) |
| `PATCH` | `/api/v1/employees/:employeeId/role` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Changes role (blocks self-change & `SUPER_ADMIN` escalation; revokes JWT) |
| `PATCH` | `/api/v1/employees/:employeeId/status` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Soft-activates/deactivates/suspends employee (revokes JWT) |
| `PATCH` | `/api/v1/employees/:employeeId/work-status` | Self or authorized manager | Updates `workStatus` and `isAvailableForLeads` |
| `GET` | `/api/v1/employees/:employeeId/stats` | Scoped (or self) | Returns live workload & downstream lead/call/follow-up counts |

### 5.4 Postman Testing Example (`POST /api/v1/employees`)
- Header: `Authorization: Bearer <superAdminOrBranchManagerJwt>`
```json
{
  "fullName": "Priya Nair",
  "email": "priya.nair@intellicall.ai",
  "password": "Password123",
  "phone": "+919845012345",
  "role": "TELECALLER",
  "branchId": "<branchId>",
  "designation": "Senior Sales Executive",
  "maxLeadCapacity": 40,
  "skills": ["SAAS", "FINTECH"],
  "languages": ["EN", "HI"]
}
```


---

## Phase 6: Team Management (Implemented — Integration Tests Pending Atlas Access)

### 6.1 Purpose
Provides branch-scoped team management under multi-tenant organization boundaries: team creation respecting `Organization.limits.maxTeams`, team leader assignment, member addition/removal/reassignment respecting `capacity.maxMembers`, team working hours, lead distribution configuration, real workload/performance analytics, and safe deletion guards.

### 6.2 Team Model (`src/models/Team.model.js`)
- **Fields:** `organizationId` (ref `Organization`), `branchId` (ref `Branch`), `name`, `code` (uppercase, unique per org+branch), `description`, `teamLeaderId` (ref `User`), `capacity` (`maxMembers`, `maxActiveLeads`), `workingDays`, `workingHours`, `leadDistribution` (`autoDistributionEnabled`, `strategy`: `ROUND_ROBIN | LEAST_ACTIVE | SKILL_BASED`), `status` (`ACTIVE | INACTIVE`), `createdBy`, `updatedBy`.
- **Indexes:** `{ organizationId: 1, branchId: 1, code: 1 }` (unique), `{ organizationId: 1, branchId: 1, status: 1 }`, `{ organizationId: 1, teamLeaderId: 1 }`.

### 6.3 API Endpoints (`/api/v1/teams`)
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| `POST` | `/api/v1/teams` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Creates team inside active branch (checks `maxTeams` & same-branch leader) |
| `GET` | `/api/v1/teams` | Authenticated (org/branch/team-scoped) | Paginated team listing with search and filters |
| `GET` | `/api/v1/teams/:teamId` | Scoped | Retrieves team details |
| `PATCH` | `/api/v1/teams/:teamId` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Updates profile, capacity, hours, distribution config |
| `PATCH` | `/api/v1/teams/:teamId/status` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Activates/deactivates team |
| `PATCH` | `/api/v1/teams/:teamId/leader` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Assigns/unassigns same-branch active `TEAM_LEADER` |
| `POST` | `/api/v1/teams/:teamId/members` | `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` (own team) | Adds/transfers active same-branch employee respecting `maxMembers` |
| `DELETE` | `/api/v1/teams/:teamId/members/:employeeId` | `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` (own team) | Removes non-leader member from team |
| `GET` | `/api/v1/teams/:teamId/members` | Scoped | Paginated list of team members |
| `GET` | `/api/v1/teams/:teamId/analytics` | `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` (own team) | Real member workload & downstream lead/call counts |
| `DELETE` | `/api/v1/teams/:teamId` | `SUPER_ADMIN`, `BRANCH_MANAGER` | Blocks deletion (`409`) if members or records exist |

### 6.4 Postman Testing Example (`POST /api/v1/teams`)
- Header: `Authorization: Bearer <superAdminOrBranchManagerJwt>`
```json
{
  "branchId": "<branchId>",
  "name": "Outbound Titans",
  "code": "TITANS",
  "description": "High-priority outbound sales team",
  "teamLeaderId": "<teamLeaderUserId>",
  "capacity": { "maxMembers": 15, "maxActiveLeads": 400 },
  "leadDistribution": { "autoDistributionEnabled": true, "strategy": "LEAST_ACTIVE" }
}
```


---

## Phase 7: Customer CRM (Implemented — Integration Tests Pending Atlas Access)

### 7.1 Purpose
Provides multi-tenant Customer CRM scoped by organization, branch, and telecaller ownership: customer creation/updates, normalized phone deduplication, non-destructive potential duplicate flagging & manual review, notes, status history, activity timeline, CSV import (`multer` 2 MB `.csv` validation), and spreadsheet-formula-safe CSV export.

### 7.2 Customer Model (`src/models/Customer.model.js`)
- **Fields:** `customerCode` (uppercase unique per org), `organizationId`, `branchId`, `assignedTo` (ref `User`), `name`, `primaryPhone`, `normalizedPhone` (unique per org), `alternatePhone`, `normalizedAlternatePhone`, `email`, `company`, `location`, `address`, `source`, `customerType`, `tags`, `preferences`, `notes`, `status`, `statusHistory`, `timeline`, `potentialDuplicateOf`, `duplicateReviewStatus` (`NONE | FLAGGED | REVIEWED_NOT_DUPLICATE`), `createdBy`, `updatedBy`.
- **Indexes:** `{ organizationId: 1, customerCode: 1 }` (unique), `{ organizationId: 1, normalizedPhone: 1 }` (unique), `{ organizationId: 1, branchId: 1, status: 1 }`, `{ organizationId: 1, branchId: 1, assignedTo: 1 }`, `{ organizationId: 1, email: 1 }`, `{ organizationId: 1, duplicateReviewStatus: 1 }`, `{ organizationId: 1, createdAt: -1 }`.

### 7.3 Utilities & Middleware Added
- `src/utils/phone.js`: `normalizePhone`, `getPhoneMatchTail`.
- `src/utils/csv.js`: `sanitizeCsvCell` (escapes `=`, `+`, `-`, `@`, `\t`, `\r` prefixes), `serializeToCsv`, `parseCsvText`.
- `src/middlewares/upload.middleware.js`: `uploadSingleCsv` (`multer` memory storage, 2 MB limit, `.csv` extension + MIME type validation).

### 7.4 API Endpoints (`/api/v1/customers`)
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| `POST` | `/api/v1/customers` | `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`, `TELECALLER` | Creates customer; rejects exact phone duplicates (`409`); flags potential duplicates |
| `GET` | `/api/v1/customers` | CRM roles (scoped) | Search, filter, sort, and paginate customers |
| `GET` | `/api/v1/customers/duplicates` | `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` | Lists flagged potential duplicate customers for manual review |
| `GET` | `/api/v1/customers/export` | `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` | Exports formula-safe CSV |
| `POST` | `/api/v1/customers/import` | `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` | Validates & imports `.csv` rows (max 1000 rows) |
| `GET` | `/api/v1/customers/:customerId` | CRM roles (scoped) | Views customer profile |
| `PATCH` | `/api/v1/customers/:customerId` | CRM roles (scoped) | Updates profile & status (appends `statusHistory` + `timeline`) |
| `POST` | `/api/v1/customers/:customerId/notes` | CRM roles (scoped) | Adds customer note & timeline entry |
| `PATCH` | `/api/v1/customers/:customerId/duplicate-review` | `SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` | Updates duplicate review decision (no auto-merge) |
| `GET` | `/api/v1/customers/:customerId/history` | CRM roles (scoped) | Returns notes, statusHistory, timeline & associated leads/calls/followUps |

### 7.5 Postman Testing Example (`POST /api/v1/customers`)
- Header: `Authorization: Bearer <token>`
```json
{
  "branchId": "<branchId>",
  "name": "Vikram Singh",
  "primaryPhone": "+919876543210",
  "email": "vikram@acme.com",
  "company": "Acme Corp",
  "location": "Bengaluru",
  "customerType": "BUSINESS",
  "tags": ["VIP", "SAAS"],
  "initialNote": "Requested enterprise pricing"
}
```


---

## Phases 8–22 Summary (All Remaining Modules Completed)

All remaining modules through Phase 22 have been implemented using modular MVC + service architecture:
- **Phase 8 (Lead Management):** `src/models/Lead.model.js`, `src/services/lead.service.js`, `src/routes/lead.routes.js` (`/api/v1/leads`) — full CRUD, status transitions, conversion, timeline, neglected/overdue lead queries, and CSV import.
- **Phase 9 (Intelligent Lead Assignment):** `src/models/LeadAssignment.model.js`, `src/services/leadAllocation/leadAssignment.service.js`, `src/routes/leadAssignment.routes.js` (`/api/v1/lead-assignments`) — explainable rule-based auto-assignment (`LEAST_ACTIVE`, `ROUND_ROBIN`, `WORKLOAD_BALANCED`, `SKILL_BASED`), atomic capacity reservation, working-hours validation, bulk/rebalance, and history.
- **Phases 10–11 (Telephony & Optional Exotel):** `src/integrations/telephony/{TelephonyProvider,MockTelephonyProvider,ExotelProvider,TelephonyFactory}.js`, `src/integrations/storage/StorageProvider.js`, `src/models/{Call,CallRecording}.model.js`, `src/services/call.service.js`, `src/routes/{call,telephony}.routes.js` (`/api/v1/calls`, `/api/v1/telephony`) — free `MOCK` provider (`isSimulated: true`), optional Exotel v1 adapter, idempotent/out-of-order-safe webhooks, and short-lived signed recording access.
- **Phases 12–13 (Follow-ups & Tasks):** `src/models/{FollowUp,Task}.model.js`, `src/services/{followUp,task}.service.js`, `src/routes/{followUp,task}.routes.js` (`/api/v1/follow-ups`, `/api/v1/tasks`) — idempotent follow-up creation on call outcomes, overdue/escalation workflows, and task comments/completion.
- **Phases 14–17 (AI Intelligence, Customer Memory, Performance & Predictive Lead Intel):** `src/integrations/ai/AiProvider.js`, `src/models/{CallAnalysis,CustomerMemory,PerformanceSnapshot}.model.js`, `src/services/conversation/conversationIntelligence.service.js`, `src/services/customerMemory.service.js`, `src/services/analytics/{performanceAnalytics,predictiveLead}.service.js`, `src/routes/{conversation,customerMemory,analytics}.routes.js` — async AI pipeline disabled cleanly when unconfigured, traceable customer memory pre-call brief, real-data analytics separating simulated vs real calls, and explainable non-ML lead scoring.
- **Phases 18–21 (Notifications, BI Reports, Audit Logs & Background Jobs):** `src/integrations/email/EmailProvider.js`, `src/models/{Notification,AuditLog}.model.js`, `src/services/{notification,report,auditLog}.service.js`, `src/jobs/jobRunner.js`, `src/routes/{notification,report,auditLog}.routes.js` — in-app notifications, paginated aggregation BI reports + formula-safe CSV export, immutable redacted audit logs, and idempotent background jobs.
- **Phase 22 (Testing & Docs):** Full offline unit tests (`tests/unit/*.test.js`), end-to-end integration suites (`tests/integration/*.test.js`), and dedicated guides (`API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `ENVIRONMENT_SETUP.md`, `TELEPHONY_SETUP.md`, `SECURITY_DOCUMENTATION.md`, `BACKEND_IMPLEMENTATION_STATUS.md`).
