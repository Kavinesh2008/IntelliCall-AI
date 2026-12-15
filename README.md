# IntelliCall AI

### Enterprise Telecalling ERP & CRM Platform

**Every Conversation. One Intelligent Workspace.**

<p align="center">
  A unified enterprise platform for intelligent telecalling, customer relationship management, lead operations, and real-time business communication.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Enterprise%20CRM-2563EB?style=for-the-badge" alt="Enterprise CRM"/>
  <img src="https://img.shields.io/badge/Architecture-Multi--Tenant-7C3AED?style=for-the-badge" alt="Multi Tenant"/>
  <img src="https://img.shields.io/badge/Access-Role--Based-0891B2?style=for-the-badge" alt="Role Based Access"/>
  <img src="https://img.shields.io/badge/Communication-Real--Time-16A34A?style=for-the-badge" alt="Real Time"/>
</p>

<p align="center">
  <a href="#overview">Overview</a> •
  <a href="#features">Features</a> •
  <a href="#technology-stack">Tech Stack</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="#contributing">Contributing</a>
</p>

---

## Overview

**IntelliCall AI** is a multi-tenant, role-based enterprise telecalling ERP and CRM platform built to centralize organizational communication, customer interactions, employee management, and operational workflows.

Powered by React, TypeScript, Node.js, Express.js, and MongoDB Atlas, IntelliCall AI combines CRM functionality with browser-based calling, cloud telephony integrations, real-time notifications, automated follow-ups, and organizational reporting.

The platform provides a unified workspace where organizations can manage branches, employees, teams, leads, customers, calling activities, and performance analytics.

Its secure architecture ensures that organizational and branch-level data remains isolated through structured tenant management and role-based access control.

### Why IntelliCall AI?

- Centralized management of telecalling and CRM operations.
- Secure organization and branch-level data isolation.
- Structured employee hierarchy and role-based workspaces.
- Integrated browser-based and external telephony providers.
- Automated follow-up scheduling and task management.
- Real-time communication and operational notifications.
- Comprehensive reporting, exports, and audit tracking.

---

## Technology Stack

The platform is built using modern frontend, backend, database, and communication technologies.

### Frontend

<p>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React"/></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript"/></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite"/></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS"/></a>
  <a href="https://reactrouter.com/"><img src="https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white" alt="React Router"/></a>
</p>

### Backend

<p>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js"/></a>
  <a href="https://expressjs.com/"><img src="https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express.js"/></a>
  <a href="https://mongoosejs.com/"><img src="https://img.shields.io/badge/Mongoose-880000?style=for-the-badge&logo=mongoose&logoColor=white" alt="Mongoose"/></a>
  <a href="https://zod.dev/"><img src="https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod"/></a>
</p>

### Database & Authentication

<p>
  <a href="https://www.mongodb.com/atlas"><img src="https://img.shields.io/badge/MongoDB_Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB Atlas"/></a>
  <a href="https://jwt.io/"><img src="https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white" alt="JWT"/></a>
  <a href="https://github.com/kelektiv/node.bcrypt.js"><img src="https://img.shields.io/badge/bcrypt-Authentication-4B5563?style=for-the-badge" alt="bcrypt"/></a>
</p>

### Real-Time Communication & Telephony

<p>
  <a href="https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API"><img src="https://img.shields.io/badge/WebSockets-Real--Time-333333?style=for-the-badge" alt="WebSockets"/></a>
  <a href="https://www.asterisk.org/"><img src="https://img.shields.io/badge/Asterisk-ARI-FD5A1E?style=for-the-badge" alt="Asterisk"/></a>
  <a href="https://www.exotel.com/"><img src="https://img.shields.io/badge/Exotel-Telephony-0055A4?style=for-the-badge" alt="Exotel"/></a>
  <a href="https://www.plivo.com/"><img src="https://img.shields.io/badge/Plivo-Communications-00A4E4?style=for-the-badge" alt="Plivo"/></a>
  <a href="https://sipjs.com/"><img src="https://img.shields.io/badge/SIP.js-WebRTC-6366F1?style=for-the-badge" alt="SIP.js"/></a>
</p>

### Tools & Libraries

<p>
  <a href="https://axios-http.com/"><img src="https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white" alt="Axios"/></a>
  <a href="https://recharts.org/"><img src="https://img.shields.io/badge/Recharts-8884D8?style=for-the-badge" alt="Recharts"/></a>
  <a href="https://www.framer.com/motion/"><img src="https://img.shields.io/badge/Framer_Motion-0055FF?style=for-the-badge&logo=framer&logoColor=white" alt="Framer Motion"/></a>
  <a href="https://lucide.dev/"><img src="https://img.shields.io/badge/Lucide_React-F56565?style=for-the-badge" alt="Lucide React"/></a>
</p>

---

## Features

### 1. Secure Multi-Tenant Architecture

- Organization and branch-level tenant isolation.
- Six-role enterprise access hierarchy.
- JWT-based authentication.
- Password hashing with bcrypt.
- Token version-based session revocation.
- One-time Super Admin bootstrap through `/setup`.
- Restricted operational user registration.

### 2. Role-Based Workspaces

Dedicated dashboards, navigation, and permissions for different organizational responsibilities.

### 3. Centralized Calling Workspace

- Integrated browser-based dialpad.
- Lead and customer context during calls.
- SIP/WebRTC integration using sip.js.
- Pluggable telephony provider architecture.
- Support for MOCK, ASTERISK, EXOTEL, and PLIVO.
- Automatic post-call disposition capture.
- Next follow-up scheduling.

### 4. CRM & Lead Management

- Lead creation and management.
- CSV/XLSX bulk lead import.
- Intelligent lead distribution.
- Centralized customer directory.
- Call history management.
- Authorized call recording playback.

### 5. Follow-Up & Task Management

Organized follow-up queues:

- Due Today
- Overdue
- Upcoming
- Completed

One-click **Call Now** functionality launches the Calling Workspace directly from a follow-up.

### 6. Real-Time Notifications

- Authenticated WebSocket communication.
- Live call status updates.
- Reminder notifications.
- Real-time activity updates.

### 7. Reports, Exports & Audit Logs

- Organization and branch-scoped reporting.
- Operational performance monitoring.
- CSV, PDF, and XLSX exports.
- Immutable audit trails.

---

## User Roles & Permissions

IntelliCall AI provides six enterprise roles with distinct responsibilities and access permissions.

| Role | Scope & Responsibilities |
|---|---|
| **Super Admin** (`SUPER_ADMIN`) | Organization-wide governance, branch creation, Branch Admin appointments, reports, and audit logs. |
| **Branch Admin** (`BRANCH_ADMIN`) | Manages assigned branch teams, employees, leads, customers, call monitoring, and reports. |
| **Branch Manager** (`BRANCH_MANAGER`) | Oversees teams, lead distribution, calling activity, follow-ups, and branch productivity. |
| **Team Leader** (`TEAM_LEADER`) | Supervises team members, monitors calls and follow-ups, and reassigns leads. |
| **Telecaller** (`TELECALLER`) | Handles assigned leads, operates the Calling Workspace, records dispositions, and manages follow-ups. |
| **Employee** (`EMPLOYEE`) | Manages assigned tasks, leads, and follow-ups, with calling access when permitted. |

---

## System Architecture

IntelliCall AI follows a modular full-stack architecture designed for maintainability, scalability, and secure communication.

| Layer | Technologies & Responsibilities |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, role-based navigation and dashboards |
| Backend | Node.js, Express.js, REST API, controllers, services, and middleware |
| Database | MongoDB Atlas, Mongoose, multi-tenant schemas |
| Authentication | JWT, bcrypt, token versioning, RBAC |
| Real-Time | Authenticated WebSocket server and notifications |
| Telephony | Mock, Asterisk ARI/WebRTC, Exotel, Plivo |

For detailed module-level documentation, refer to:

**[System Architecture & Deployment Guide](docs/architecture.md)**

---

## Repository Structure

```text
IntelliCall-AI/
│
├── docs/
│   └── architecture.md
│
├── frontend/
│   ├── src/
│   │   ├── components/      # UI components and layouts
│   │   ├── config/          # Runtime configuration
│   │   ├── constants/       # Roles, labels, navigation
│   │   ├── contexts/        # Auth, WebSocket, Theme
│   │   ├── pages/           # Dashboards, CRM, Calling, Reports
│   │   ├── routes/          # Protected and role-based routes
│   │   ├── services/        # API and domain services
│   │   └── types/           # TypeScript contracts
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
│
├── src/
│   ├── config/              # Environment and database
│   ├── constants/           # Roles and permissions
│   ├── controllers/         # HTTP request handlers
│   ├── integrations/        # Telephony, storage, AI, email
│   ├── jobs/                # Scheduled background jobs
│   ├── middlewares/         # Auth, RBAC, tenant isolation
│   ├── models/              # Mongoose schemas
│   ├── realtime/            # WebSocket server
│   ├── routes/              # REST API routes
│   ├── scripts/             # Development scripts
│   ├── services/            # Business logic
│   ├── utils/               # Shared utilities
│   ├── validators/          # Zod validation schemas
│   ├── app.js
│   └── server.js
│
├── tests/
│   ├── unit/
│   └── integration/
│
├── asterisk-config/
├── .env.example
├── .gitignore
└── package.json
```

---

## Getting Started

Follow the steps below to set up IntelliCall AI locally.

### Prerequisites

Make sure you have the following installed:

- [Node.js](https://nodejs.org/) >= 18
- npm
- [MongoDB Atlas](https://www.mongodb.com/atlas) account or MongoDB connection string
- Git

### 1. Clone the Repository

```bash
git clone <repository-url>
cd IntelliCall-AI
```

### 2. Backend Setup

Install the backend dependencies from the repository root.

```bash
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Configure the required environment variables.

Run offline unit tests:

```bash
npm run test:unit
```

Start the backend development server:

```bash
npm run dev
```

The backend runs on port `5000` by default.

Verify backend health:

```text
http://localhost:5000/api/v1/health
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create the frontend environment file:

```bash
cp .env.example .env
```

Run TypeScript checks:

```bash
npm run typecheck
```

Start the frontend:

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000
```

### 4. Initial Super Admin Setup

When no Super Admin account exists, navigate to:

```text
http://localhost:3000/setup
```

Use the configured `BOOTSTRAP_ADMIN_KEY` to complete the initial setup.

---

## Environment Configuration

The application uses separate environment configurations for the backend and frontend.

### Backend Configuration

File: `.env.example`

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `MONGO_URI` | MongoDB connection string |
| `DB_NAME` | Application database name |
| `TEST_DB_NAME` | Integration test database |
| `CORS_ORIGIN` | Allowed frontend origin |
| `JWT_SECRET` | JWT signing secret |
| `BOOTSTRAP_ADMIN_KEY` | Initial Super Admin setup key |
| `TELEPHONY_PROVIDER` | Selected telephony provider |

Additional optional configurations:

- `ASTERISK_*`
- `EXOTEL_*`
- `PLIVO_*`
- `AI_*`

### Frontend Configuration

File: `frontend/.env.example`

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | Backend REST API base URL |
| `VITE_WS_URL` | WebSocket server URL |
| `VITE_DATA_MODE` | Application data mode |

**Security Notice:** Never commit `.env` files, passwords, API keys, or real provider credentials to GitHub.

---

## Deployment

### Frontend Deployment — Vercel

The React + Vite frontend includes Vercel SPA rewrite configuration.

1. Import the repository into [Vercel](https://vercel.com/).
2. Set the Root Directory to `frontend`.
3. Select Vite as the framework preset.
4. Configure the following environment variables:

```env
VITE_API_BASE_URL=https://<your-backend-domain>/api/v1
VITE_WS_URL=wss://<your-backend-domain>/ws
VITE_DATA_MODE=api
```

5. Deploy the application.

### Backend Deployment — Persistent Node.js Hosting

The backend requires persistent connections for WebSockets, Asterisk ARI listeners, and scheduled reminder jobs.

Supported deployment options include:

- [Render](https://render.com/)
- [Railway](https://railway.com/)
- [Fly.io](https://fly.io/)
- VPS hosting

Start the production backend using:

```bash
npm start
```

Configure the deployed frontend domain in `CORS_ORIGIN`.

---

## Telephony Integration

IntelliCall AI follows a provider adapter pattern that supports multiple telephony configurations.

| Provider | Description |
|---|---|
| **MOCK** | Simulates calling workflows without external telephony infrastructure. |
| **ASTERISK** | Supports Asterisk ARI and SIP/WebRTC integration. |
| **EXOTEL** | Integrates with Exotel telephony services. |
| **PLIVO** | Integrates with Plivo communication services. |

### Mock Telephony Mode

The default local and demo configuration is:

```env
TELEPHONY_PROVIDER=mock
```

Mock mode simulates the complete call lifecycle, WebSocket events, call history, and post-call disposition without requiring external VoIP infrastructure.

### Live Telephony Mode

Real PSTN/WebRTC calling requires valid provider credentials or a reachable Asterisk PBX server with ARI and SIP trunk configuration.

Refer to the corresponding setup documentation:

- `ASTERISK_SETUP.md`
- `TELEPHONY_SETUP.md`

---

## Project Status

| Component | Status |
|---|---|
| Backend REST APIs | Implemented |
| MongoDB Atlas Integration | Implemented |
| Multi-Tenant Architecture | Implemented |
| Role-Based Access Control | Implemented |
| WebSocket Notifications | Implemented |
| CRM & Lead Management | Implemented |
| Calling Workspace | Implemented |
| Follow-Ups & Task Management | Implemented |
| Reports & Exports | Implemented |
| Offline Backend Unit Tests | 62/62 Passing |
| Frontend Production Build | Verified |
| Live PSTN Calling | Requires External Provider Configuration |

---

## Contributing

Contributions are welcome!

If you are interested in improving IntelliCall AI, fixing bugs, or introducing new features, follow the contribution workflow:

1. Fork the repository.
2. Clone your fork.
3. Create a dedicated feature branch.
4. Implement your changes.
5. Test your changes.
6. Commit and push your branch.
7. Open a Pull Request against the original repository.

Example:

```bash
git checkout -b feature/your-feature-name

git add .

git commit -m "feat: describe your changes"

git push origin feature/your-feature-name
```

Please follow the existing project structure and coding conventions when submitting contributions.

---

## Security

Security is a fundamental part of IntelliCall AI.

- Never expose environment secrets or API credentials.
- Follow secure authentication and authorization practices.
- Respect organization and branch-level access restrictions.
- Do not publish sensitive security vulnerabilities in public issues.
- Report security concerns privately to the project maintainers.

---

<p align="center">
  <strong>IntelliCall AI</strong>
  <br/>
  Every Conversation. One Intelligent Workspace.
</p>

<p align="center">
  Built to bring enterprise communication, telecalling, and customer management into one intelligent platform.
</p>
