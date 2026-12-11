# IntelliCall AI — Enterprise Telecalling ERP & CRM Platform

IntelliCall AI is a multi-tenant, multi-branch Enterprise Telecalling ERP & CRM platform built with **Node.js**, **Express.js**, **MongoDB Atlas (Mongoose)**, **React + TypeScript + Vite + Tailwind CSS**, real-time **WebSockets (`ws`)**, and **Asterisk PBX / WebRTC (`sip.js`)** support.

---

## Key Capabilities

- **Multi-Tenant & Multi-Branch Isolation:** Strict organization, branch, team, and employee ownership enforced on every backend service and query.
- **6-Role RBAC:**
  - `SUPER_ADMIN` — Organization-wide administration, central Asterisk PBX configuration, strictly **two central virtual numbers** (1 inbound + 1 outbound), branch/employee governance, BI reports, audit logs.
  - `BRANCH_ADMIN` — Branch-level teams, employees, unique extension assignment (`1001+`), Excel/CSV lead import, customers, leads, calls, authorized branch recordings, branch reports & audit logs.
  - `BRANCH_MANAGER` — Daily branch operations, team/employee supervision, lead allocation, follow-up & conversion tracking.
  - `TEAM_LEADER` — Team supervision, lead reassignment, overdue follow-up escalations, team analytics.
  - `TELECALLER` & `EMPLOYEE` — Assigned leads/customers, outbound & browser-to-browser internal extension calling, post-call dispositions, scheduled follow-ups, personal tasks & scorecard, live WebSocket notifications.
- **Telephony & Browser WebRTC (`MOCK` + `ASTERISK` PJSIP/ARI + `EXOTEL` + `PLIVO`):**
  - Provider-independent abstraction (`MockTelephonyProvider`, `AsteriskProvider`, `ExotelProvider`, `PlivoProvider`).
  - Unique per-employee WebRTC extensions (`Extension` registry), `GET /api/v1/telephony/my-extension`, real ARI probe (`POST /api/v1/telephony/test-connection`), and PJSIP config generator (`GET /api/v1/telephony/asterisk/pjsip-config`).
  - Authorized recording access tokens (`GET /api/v1/calls/:callId/recording`) and local stream delivery (`GET /api/v1/calls/recordings/stream/:token`) with audit logging.
- **CRM, Leads, Follow-ups & Reporting:**
  - Excel (`.xlsx`/`.xls`) & CSV lead spreadsheet preview (`POST /api/v1/leads/import/preview`) + import (`POST /api/v1/leads/import`).
  - Rule-based intelligent lead distribution (`LEAST_ACTIVE`, `ROUND_ROBIN`, `WORKLOAD_BALANCED`, `SKILL_BASED`) + explainable priority scoring.
  - Formula-safe **CSV**, **Excel (`.xlsx`)**, and **PDF (`.pdf`)** BI report exports.
- **Real-Time WebSocket Engine (`/ws`):** JWT-authenticated rooms for live incoming call popups, call status sync, lead assignments, and unread notification counters.

---

## Project Structure

- `src/` — Express.js ES module backend (`config/`, `constants/`, `controllers/`, `middlewares/`, `models/`, `routes/`, `services/`, `realtime/`, `integrations/`, `validators/`, `utils/`)
- `frontend/` — React + TypeScript + Vite + Tailwind frontend (`npm run dev`, `npm run build`)
- `asterisk-config/` — Production templates for Asterisk (`pjsip.conf`, `http.conf`, `extensions.conf`, `ari.conf`, `manager.conf`)
- `tests/` — Node built-in test runner unit (`tests/unit/`) & MongoDB Atlas integration (`tests/integration/` on `intelliCallDB_test`)

---

## Hierarchical Account Setup (No Public Registration)

Public self-registration is disabled (`POST /api/v1/auth/register` returns `403`).
1. **Initial Super Admin Setup:** When no `SUPER_ADMIN` exists in MongoDB, visit `/setup` (or call `POST /api/v1/auth/bootstrap-super-admin` with `BOOTSTRAP_ADMIN_KEY` from `.env`). Once created, `/setup` is permanently locked.
2. **Super Admin creates Branch Admins:** From **Employees** (`/employees`), `SUPER_ADMIN` creates `BRANCH_ADMIN` / `BRANCH_MANAGER` accounts and assigns them to branches under **Branches** (`/branches`).
3. **Branch Admin creates Team Leaders & Employees/Telecallers:** From **Employees** (`/employees`) and **Teams** (`/teams`), `BRANCH_ADMIN` creates `TEAM_LEADER`, `TELECALLER`, and `EMPLOYEE` accounts and generates unique extensions (`1001+`).
4. **Testing MOCK Calling:** In `.env`, keep `TELEPHONY_PROVIDER=mock`, sign in at `/login`, open **Calling Workspace** (`/calls`), dial any assigned lead or enter a manual phone number, and test status transitions + the automatic post-call disposition modal.
5. **Configuring Asterisk / Exotel / Plivo:** Configure `ASTERISK_*`, `EXOTEL_*`, or `PLIVO_*` in `.env` (or manage Asterisk & the 2 central virtual numbers at `/telephony-config` as `SUPER_ADMIN`).

## Running Locally

### 1. Backend (`c:\Users\kavin\OneDrive\Documents\IntelliCall`)
```powershell
npm install
copy .env.example .env   # Configure MONGO_URI, DB_NAME=intelliCallDB, JWT_SECRET, etc.
npm run dev              # Development server (port 5000 + WebSocket ws://localhost:5000/ws)
```

### 2. Frontend (`frontend/`)
```powershell
cd frontend
npm install
npm run dev              # Vite dev server (http://localhost:5173)
```

### 3. Tests & Verification
```powershell
npm run test:unit        # Offline unit tests
npm test                 # Full unit + MongoDB Atlas integration suite (uses intelliCallDB_test)
cd frontend && npm run build
```

---

## Additional Documentation

- [ASTERISK_WEBRTC_SETUP.md](./ASTERISK_WEBRTC_SETUP.md) — Asterisk PJSIP, ARI, WSS, and WebRTC dialing guide
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — API endpoints & RBAC overview
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — Collections & relationships
- [ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md) — Environment configuration
- [SECURITY_DOCUMENTATION.md](./SECURITY_DOCUMENTATION.md) — Tenant isolation, secret redaction & OWASP controls
