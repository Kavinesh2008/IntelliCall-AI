# IntelliCall AI — System Architecture

## 1. High-Level Overview

IntelliCall AI is a multi-tenant Enterprise Telecalling ERP & CRM platform composed of:

1. **Frontend SPA (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Recharts, Framer Motion, and `sip.js` (WebRTC browser extension support).
2. **Backend API & Real-Time Server (`src/`)**: Node.js (ES Modules), Express.js, Mongoose ODM, JWT + bcrypt authentication, Zod validation, and `ws` WebSocket server.
3. **Database**: MongoDB Atlas (`intelliCallDB` for runtime, `intelliCallDB_test` for isolated integration testing).
4. **Telephony Abstraction (`src/integrations/telephony/`)**: Provider-agnostic call orchestration supporting `MOCK` mode for local/demo testing and `ASTERISK` (ARI + WebRTC/SIP), `EXOTEL`, and `PLIVO` adapters for real PSTN/VoIP calling.

---

## 2. Backend Architecture (`src/`)

The backend follows a strict layered MVC + Service architecture:

| Directory | Responsibility |
| :--- | :--- |
| `src/config/` | Environment loading (`env.js`) and MongoDB connection lifecycle (`db.js`). |
| `src/constants/` | Role enums, permissions, call statuses, and shared domain constants. |
| `src/models/` | Mongoose schemas with multi-tenant `organizationId` / `branchId` indexes (`User`, `Organization`, `Branch`, `Team`, `Customer`, `Lead`, `LeadAssignment`, `Call`, `CallRecording`, `FollowUp`, `Task`, `Notification`, `AuditLog`, etc.). |
| `src/validators/` | Zod request validation schemas for payloads, queries, and route params. |
| `src/middlewares/` | JWT verification, role-based access control (`authorize`), organization/branch tenant scoping, rate limiting, and centralized error handling. |
| `src/controllers/` | Thin HTTP request/response handlers delegating all business logic to services. |
| `src/services/` | Core domain logic (auth, organizations, branches, employees, teams, customers, leads, intelligent distribution, calls, follow-ups, tasks, notifications, reports/exports, audit logs). |
| `src/integrations/` | External provider adapters for telephony (`mock`, `asterisk`, `exotel`, `plivo`), storage, AI, and email. |
| `src/realtime/` | Authenticated WebSocket server (`/ws`) broadcasting live call status updates and notifications scoped by user/branch/organization. |
| `src/jobs/` | Background schedulers for follow-up reminders and periodic maintenance. |
| `src/routes/` | Versioned REST route registration under `/api/v1`. |
| `src/utils/` | `ApiError`, `ApiResponse`, `asyncHandler`, and shared helpers. |
| `src/scripts/` | Safe development seeding utilities (`seed:dev`). |

---

## 3. Frontend Architecture (`frontend/src/`)

The frontend is organized into clean, typed layers:

| Directory | Responsibility |
| :--- | :--- |
| `frontend/src/config/` | Runtime environment resolution (`env.ts`: `VITE_API_BASE_URL`, `VITE_WS_URL`, `VITE_DATA_MODE`). |
| `frontend/src/constants/` | Role metadata, navigation definitions, and UI labels. |
| `frontend/src/types/` | TypeScript interfaces aligned with backend API contracts. |
| `frontend/src/contexts/` | `AuthContext`, `WebSocketContext`, `ThemeContext`, and toast/notification state. |
| `frontend/src/services/` | Axios client with JWT interceptors + domain API service modules (`auth`, `branches`, `employees`, `teams`, `customers`, `leads`, `calls`, `followUps`, `tasks`, `reports`, `auditLogs`, etc.). |
| `frontend/src/routes/` | Protected route guards and role-aware routing (`App.tsx` / `routes/`). |
| `frontend/src/components/` | Reusable layout shell (`Sidebar`, `Topbar`), calling dialpad, disposition modal, data tables, KPI cards, and modals. |
| `frontend/src/pages/` | Role-specific dashboards and operational pages (Landing, Login, Initial Super Admin Setup, Dashboards, Calling Workspace, Call History, Leads, Customers, Follow-ups, Tasks, Branches, Employees, Teams, Reports, Audit Logs, Profile). |

---

## 4. Multi-Tenant Hierarchy & RBAC

```text
SUPER_ADMIN (Organization-wide governance, branches, branch admins, org reports)
 ├── BRANCH_ADMIN / BRANCH_MANAGER (Single branch operations, teams, employees, branch CRM & reports)
 │    ├── TEAM_LEADER (Assigned team supervision, lead reassignment, team follow-ups & calls)
 │    ├── TELECALLER (Assigned leads, Calling Workspace, call dispositions, follow-ups, tasks)
 │    └── EMPLOYEE (Assigned tasks, leads/follow-ups, optional calling permission)
```

- Every business record carries `organizationId` (and `branchId` for branch-scoped entities).
- Public self-registration is disabled for operational roles; initial setup creates the first `SUPER_ADMIN` and `Organization` once via `BOOTSTRAP_ADMIN_KEY`.

---

## 5. Deployment Model (Vercel + Persistent Backend)

Because the backend maintains a persistent HTTP server, an authenticated WebSocket endpoint (`/ws`), an Asterisk ARI WebSocket listener, and background reminder jobs, **only the frontend SPA is deployed to Vercel**:

- **Frontend (`frontend/`) → Vercel**
  - Framework preset: `Vite`
  - Root directory: `frontend`
  - Build command: `npm run build`
  - Output directory: `dist`
  - SPA routing: Configured in `frontend/vercel.json` (`"/(.*)" -> "/index.html"`).
  - Environment variables: `VITE_API_BASE_URL`, `VITE_WS_URL`, `VITE_DATA_MODE=api`.
- **Backend (`src/`) → Persistent Node.js Host** (Render, Railway, Fly.io, or VPS)
  - Start command: `npm start` (`node src/server.js`)
  - Connects to MongoDB Atlas (`MONGO_URI`, `DB_NAME=intelliCallDB`).
  - Set `CORS_ORIGIN` to include your deployed Vercel frontend URL.
- **Asterisk PBX (Optional for Real PSTN/WebRTC Calling)**
  - Hosted on a Linux VPS with public/VPN connectivity; configured via `asterisk-config/` and backend `ASTERISK_*` environment variables.
