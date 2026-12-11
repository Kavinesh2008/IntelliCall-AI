# IntelliCall AI — Enterprise Telecalling ERP & CRM Platform

> **Every Conversation. One Intelligent Workspace.**  
> A multi-tenant, role-based enterprise telecalling CRM and cloud telephony platform built with React, TypeScript, Node.js, Express, MongoDB Atlas, WebSockets, and pluggable telephony providers (Mock, Asterisk ARI/WebRTC, Exotel, Plivo).

---

## Overview

IntelliCall AI centralizes branch operations, employee hierarchy, lead management, browser-based and PSTN telecalling, call dispositions, follow-up scheduling, task tracking, and branch/organization reporting inside a single secure workspace.

Every record is strictly scoped by **Organization** and **Branch**, with role-based access control across 6 enterprise roles and real-time call/notification updates over authenticated WebSockets.

---

## Key Features

- **Secure Multi-Tenant Hierarchy & Auth**: One-time Super Admin bootstrap (`/setup`), JWT + `tokenVersion` revocation, bcrypt password hashing, and strict organization/branch tenant isolation. No unrestricted public registration for operational roles.
- **Role-Based Workspaces & Navigation**: Tailored dashboards and navigation for all 6 user roles.
- **Centralized Calling Workspace**: Integrated dialpad, lead/customer context, WebRTC/SIP browser extension support (`sip.js`), pluggable telephony adapters (`MOCK`, `ASTERISK`, `EXOTEL`, `PLIVO`), and automatic post-call disposition & next follow-up capture.
- **CRM & Lead Pipeline**: Lead creation, CSV/XLSX bulk import, intelligent lead distribution, customer directory, and call history with authorized recording playback.
- **Follow-Ups & Task Management**: Categorized follow-up queues (*Due Today*, *Overdue*, *Upcoming*, *Completed*) with one-click *Call Now* launch into the Calling Workspace.
- **Real-Time Notifications**: Authenticated WebSocket server (`/ws`) pushing live call status and reminder events.
- **Reports, Exports & Audit Logs**: Role-scoped operational reports with CSV/PDF/XLSX exports and immutable audit trails.

---

## User Roles

| Role | Scope & Responsibilities |
| :--- | :--- |
| **Super Admin** (`SUPER_ADMIN`) | Organization-wide governance: creates branches, appoints Branch Admins/Managers, views org-wide reports & audit logs (restricted from operational calling). |
| **Branch Admin** (`BRANCH_ADMIN`) | Full management of an assigned branch: teams, employees, leads, customers, call monitoring, and branch reports. |
| **Branch Manager** (`BRANCH_MANAGER`) | Oversees branch teams, lead distribution, call activity, follow-up completion, and branch productivity. |
| **Team Leader** (`TEAM_LEADER`) | Supervises assigned team members, monitors team calls/follow-ups, and reassigns team leads. |
| **Telecaller** (`TELECALLER`) | Works assigned leads, operates the Calling Workspace, logs call dispositions, and manages scheduled follow-ups & tasks. |
| **Employee** (`EMPLOYEE`) | Manages assigned tasks, leads, and follow-ups (Calling Workspace available when calling permission is enabled). |

---

## Architecture Diagram

```mermaid
flowchart LR
    U[Browser Client<br/>React + TypeScript + Vite] -->|HTTPS REST /api/v1| API[Express Backend<br/>src/server.js]
    U -->|WSS /ws| WS[WebSocket Server<br/>src/realtime]
    U -.->|WebRTC SIP/WSS| AST[Asterisk PBX<br/>PJSIP + ARI]
    API --> SVC[Service Layer + RBAC + Zod]
    SVC --> DB[(MongoDB Atlas<br/>intelliCallDB)]
    SVC --> TEL[Telephony Abstraction<br/>MOCK / ASTERISK / EXOTEL / PLIVO]
    TEL -.->|ARI / HTTP| AST
```

For a detailed module-by-module breakdown, see [docs/architecture.md](docs/architecture.md).

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Recharts, Framer Motion, Lucide React, React Hook Form + Zod, `sip.js`
- **Backend**: Node.js (ES Modules), Express.js, Mongoose ODM, MongoDB Atlas, JWT (`jsonwebtoken`), `bcrypt`, `zod`, `ws`, `helmet`, `cors`, `morgan`, `multer`, `pdfkit`, `xlsx`
- **Telephony**: Provider adapter pattern (`MOCK`, `ASTERISK` ARI/WebRTC, `EXOTEL`, `PLIVO`)

---

## Repository Structure

```text
IntelliCall/
├── docs/
│   └── architecture.md        # System architecture & deployment guide
├── frontend/
│   ├── src/
│   │   ├── components/        # Layout shell, dialpad, tables, modals
│   │   ├── config/            # Runtime env config (API/WS/data mode)
│   │   ├── constants/         # Roles, labels, navigation config
│   │   ├── contexts/          # Auth, WebSocket, Theme providers
│   │   ├── pages/             # Role dashboards, CRM, Calling, Reports
│   │   ├── routes/            # Protected & role-based routes
│   │   ├── services/          # Axios API client & domain service modules
│   │   └── types/             # TypeScript API & domain contracts
│   ├── .env.example           # Frontend environment template
│   ├── package.json
│   └── vercel.json            # Vercel SPA rewrite configuration
├── src/
│   ├── config/                # Env & MongoDB Atlas connection
│   ├── constants/             # Roles, permissions, enums
│   ├── controllers/           # Thin HTTP request handlers
│   ├── integrations/          # Telephony (mock/asterisk/exotel/plivo), storage, AI, email
│   ├── jobs/                  # Scheduled background reminders
│   ├── middlewares/           # Auth, RBAC, tenant scoping, rate limiting, errors
│   ├── models/                # Mongoose multi-tenant schemas
│   ├── realtime/              # Authenticated WebSocket server (/ws)
│   ├── routes/                # /api/v1 REST routes
│   ├── scripts/               # Development seed script (seed:dev)
│   ├── services/              # Core business logic
│   ├── utils/                 # ApiError, ApiResponse, asyncHandler
│   ├── validators/            # Zod schemas
│   ├── app.js                 # Express app setup
│   └── server.js              # HTTP + WebSocket entrypoint
├── tests/
│   ├── unit/                  # Offline backend unit tests
│   └── integration/           # MongoDB Atlas integration tests
├── asterisk-config/           # Sample Asterisk PJSIP/ARI/HTTP configs
├── .env.example               # Backend environment template
├── .gitignore
└── package.json
```

---

## Local Setup

### Prerequisites

- **Node.js** >= 18
- **MongoDB Atlas** cluster (or MongoDB connection string)

### 1. Backend Setup (Repository Root)

```bash
# Install backend dependencies
npm install

# Create .env from template and configure MONGO_URI, JWT_SECRET, BOOTSTRAP_ADMIN_KEY
cp .env.example .env

# Run offline unit tests
npm run test:unit

# Start backend in development mode (port 5000)
npm run dev
```

Verify backend health: `GET http://localhost:5000/api/v1/health`

### 2. Frontend Setup (`frontend/`)

```bash
cd frontend
npm install

# Create frontend/.env from template
cp .env.example .env

# Typecheck and start Vite dev server (port 3000)
npm run typecheck
npm run dev
```

Open `http://localhost:3000` in your browser. For initial setup when no Super Admin exists, navigate to `/setup` (or click **Sign Up** on the landing page) and enter your `BOOTSTRAP_ADMIN_KEY`.

---

## Environment Configuration

Never commit `.env` files or real credentials. Use the provided templates:

- Backend template: [.env.example](.env.example) (`PORT`, `MONGO_URI`, `DB_NAME`, `TEST_DB_NAME`, `CORS_ORIGIN`, `JWT_SECRET`, `BOOTSTRAP_ADMIN_KEY`, `TELEPHONY_PROVIDER`, optional `ASTERISK_*` / `EXOTEL_*` / `PLIVO_*` / `AI_*`)
- Frontend template: [frontend/.env.example](frontend/.env.example) (`VITE_API_BASE_URL`, `VITE_WS_URL`, `VITE_DATA_MODE`)

---

## Deployment

### Frontend on Vercel

The React + Vite frontend is configured for Vercel via [frontend/vercel.json](frontend/vercel.json):

1. Import the repository in Vercel and set **Root Directory** to `frontend`.
2. Framework Preset: **Vite** (`npm run build` → `dist`).
3. Set Vercel Environment Variables:
   - `VITE_API_BASE_URL` = `https://<your-backend-domain>/api/v1`
   - `VITE_WS_URL` = `wss://<your-backend-domain>/ws`
   - `VITE_DATA_MODE` = `api`

### Backend on a Persistent Node.js Host

Because the backend serves persistent WebSockets (`/ws`), Asterisk ARI listeners, and background reminder jobs, deploy the root `src/server.js` service on **Render**, **Railway**, **Fly.io**, or a **VPS** (`npm start`), and add your Vercel domain to `CORS_ORIGIN`.

---

## Telephony Modes & External Dependencies

- **`TELEPHONY_PROVIDER=mock`** (default for local/hackathon demos): Simulates full call lifecycle, WebSocket events, call history, and post-call disposition without external VoIP hardware.
- **`TELEPHONY_PROVIDER=asterisk` / `exotel` / `plivo`**: Real PSTN/WebRTC calling requires valid provider credentials or a reachable Asterisk PBX server with ARI + SIP trunk configured (see [ASTERISK_SETUP.md](ASTERISK_SETUP.md) and [TELEPHONY_SETUP.md](TELEPHONY_SETUP.md)).

---

## Project Status

- **Backend & Database**: Modular Express `/api/v1` REST API, MongoDB Atlas (`intelliCallDB`), WebSocket notifications, and 62/62 offline unit tests passing.
- **Frontend**: TypeScript + Vite SPA with role-based dashboards, Calling Workspace, Follow-ups, CRM, Reports, and production build verified.
- **Live PSTN Calling**: Ready via provider adapters; requires live Asterisk PBX + SIP trunk or Exotel/Plivo account credentials for real carrier calls.
