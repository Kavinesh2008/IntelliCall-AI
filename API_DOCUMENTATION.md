# IntelliCall AI — API Documentation (`/api/v1`)

All endpoints return standardized `ApiResponse` envelopes:
- Success: `{ "success": true, "statusCode": 200, "message": "...", "data": {}, "meta"?: {} }`
- Error: `{ "success": false, "statusCode": 400, "message": "...", "errors": [] }`

## Health
- `GET /api/v1/health` — Public service & MongoDB connection probe (`200` connected, `503` disconnected).

## Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/bootstrap-super-admin` — One-time `SUPER_ADMIN` bootstrap (`x-bootstrap-key`).
- `POST /api/v1/auth/register` — Public registration (`EMPLOYEE`, `TELECALLER` only).
- `POST /api/v1/auth/login` — Email/password login returning JWT.
- `POST /api/v1/auth/logout` — Revokes active tokens via `tokenVersion` increment.
- `GET /api/v1/auth/me` — Returns sanitized authenticated user.
- `PATCH /api/v1/auth/change-password` — Changes password, revokes prior JWTs, returns refreshed JWT.
- `POST /api/v1/auth/forgot-password` — Issues hashed password reset token (email adapter pending).
- `POST /api/v1/auth/reset-password` — Resets password with valid token and revokes prior JWTs.
- `PATCH /api/v1/auth/users/:userId/status` — `SUPER_ADMIN` / `BRANCH_MANAGER` scoped account status update.

## Organizations (`/api/v1/organizations` — `SUPER_ADMIN` only)
- `POST /api/v1/organizations` — Create organization & link `SUPER_ADMIN`.
- `GET /api/v1/organizations` — Paginated list with `search`, `status`, `industry`, `sortBy`, `sortOrder`.
- `GET /api/v1/organizations/current` — View authenticated admin's organization.
- `GET /api/v1/organizations/:organizationId` — View organization by ID (same-org enforced).
- `PATCH /api/v1/organizations/:organizationId` — Update profile, address, subscription, limits.
- `PATCH /api/v1/organizations/:organizationId/settings` — Update operational settings.
- `PATCH /api/v1/organizations/:organizationId/status` — Update organization status (`ACTIVE`, `INACTIVE`, `SUSPENDED`).
- `GET /api/v1/organizations/:organizationId/analytics` — Real organization counts & limit utilization.
- `DELETE /api/v1/organizations/:organizationId` — Blocks deletion (`409`) if linked users or records exist.

## Branches (`/api/v1/branches`)
- `POST /api/v1/branches` (`SUPER_ADMIN`) — Create branch (validates active org, `maxBranches`, same-org manager).
- `GET /api/v1/branches` — Paginated list with `search`, `status`, `city`, `sortBy`, `sortOrder` (non-`SUPER_ADMIN` scoped to own `branchId`).
- `GET /api/v1/branches/:branchId` — Get branch details (org + branch isolation enforced).
- `PATCH /api/v1/branches/:branchId` (`SUPER_ADMIN`) — Update branch details.
- `PATCH /api/v1/branches/:branchId/settings` (`SUPER_ADMIN`, `BRANCH_MANAGER` own branch) — Update timezone, working days/hours, and branch settings.
- `PATCH /api/v1/branches/:branchId/status` (`SUPER_ADMIN`) — Activate/deactivate branch (`ACTIVE`, `INACTIVE`).
- `PATCH /api/v1/branches/:branchId/manager` (`SUPER_ADMIN`) — Assign/unassign same-org active `BRANCH_MANAGER`.
- `GET /api/v1/branches/:branchId/overview` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` own branch) — Real branch employee & downstream record counts.
- `DELETE /api/v1/branches/:branchId` (`SUPER_ADMIN`) — Blocks deletion (`409`) if linked users or records exist.

## Employees (`/api/v1/employees`)
- `POST /api/v1/employees` (`SUPER_ADMIN`, `BRANCH_MANAGER`) — Create employee account (respects `maxEmployees`, role hierarchy, active org & branch).
- `GET /api/v1/employees` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`) — Paginated directory with `search`, `role`, `status`, `workStatus`, `branchId`, `teamId`, `isAvailableForLeads`, `skill`, `language`.
- `GET /api/v1/employees/:employeeId` — View employee profile (org/branch scoped, or self).
- `PATCH /api/v1/employees/:employeeId` (`SUPER_ADMIN`, `BRANCH_MANAGER`) — Update profile & capacity/skills/languages.
- `PATCH /api/v1/employees/:employeeId/branch` (`SUPER_ADMIN`) — Assign employee to active branch in same org (clears stale `teamId`).
- `PATCH /api/v1/employees/:employeeId/team` (`SUPER_ADMIN`, `BRANCH_MANAGER`) — Assign/unassign employee team.
- `PATCH /api/v1/employees/:employeeId/role` (`SUPER_ADMIN`, `BRANCH_MANAGER`) — Guarded role change (blocks self-change & `SUPER_ADMIN` escalation, bumps `tokenVersion`).
- `PATCH /api/v1/employees/:employeeId/status` (`SUPER_ADMIN`, `BRANCH_MANAGER`) — Soft activation/deactivation/suspension (bumps `tokenVersion`).
- `PATCH /api/v1/employees/:employeeId/work-status` — Update `workStatus` and `isAvailableForLeads` (self or scoped manager).
- `GET /api/v1/employees/:employeeId/stats` — Real workload utilization and downstream lead/call/follow-up counts.

## Teams (`/api/v1/teams`)
- `POST /api/v1/teams` (`SUPER_ADMIN`, `BRANCH_MANAGER`) — Create branch-scoped team (validates `maxTeams` & same-branch `TEAM_LEADER`).
- `GET /api/v1/teams` — Paginated team list scoped by org, branch, and team membership.
- `GET /api/v1/teams/:teamId` — View team details.
- `PATCH /api/v1/teams/:teamId` (`SUPER_ADMIN`, `BRANCH_MANAGER`) — Update team profile, capacity, working hours, distribution strategy.
- `PATCH /api/v1/teams/:teamId/status` (`SUPER_ADMIN`, `BRANCH_MANAGER`) — Activate/deactivate team.
- `PATCH /api/v1/teams/:teamId/leader` (`SUPER_ADMIN`, `BRANCH_MANAGER`) — Assign/unassign same-branch active `TEAM_LEADER`.
- `POST /api/v1/teams/:teamId/members` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` own team) — Add/transfer same-branch active member respecting `maxMembers`.
- `DELETE /api/v1/teams/:teamId/members/:employeeId` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` own team) — Remove member.
- `GET /api/v1/teams/:teamId/members` — Paginated team members list.
- `GET /api/v1/teams/:teamId/analytics` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER` own team) — Real member workload & downstream counts.
- `DELETE /api/v1/teams/:teamId` (`SUPER_ADMIN`, `BRANCH_MANAGER`) — Blocks deletion (`409`) if linked members or records exist.

## Customers (`/api/v1/customers`)
- `POST /api/v1/customers` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`, `TELECALLER`) — Create customer with normalized phone dedup (`409`) and potential duplicate flagging.
- `GET /api/v1/customers` — Paginated search/filter (`search`, `branchId`, `assignedTo`, `status`, `customerType`, `source`, `tag`, `duplicateReviewStatus`).
- `GET /api/v1/customers/duplicates` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`) — List flagged potential duplicates.
- `GET /api/v1/customers/export` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`) — Export formula-injection-safe CSV.
- `POST /api/v1/customers/import` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`) — Multipart `.csv` import (`file` field, max 2 MB, max 1000 rows).
- `GET /api/v1/customers/:customerId` — View customer details.
- `PATCH /api/v1/customers/:customerId` — Update customer profile/status/assignee.
- `POST /api/v1/customers/:customerId/notes` — Add customer note.
- `PATCH /api/v1/customers/:customerId/duplicate-review` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`) — Manual duplicate review status update.
- `GET /api/v1/customers/:customerId/history` — Interaction timeline, notes, status history, and associated records.

## Leads (`/api/v1/leads`)
- `POST /api/v1/leads` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`, `TELECALLER`) — Create lead linked to same-branch customer.
- `GET /api/v1/leads` — Paginated search/filter (`status`, `priority`, `source`, `assignedTo`, `overdueOnly`, `neglectedDays`).
- `POST /api/v1/leads/import` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`) — CSV bulk lead import (creates/links customers without duplicates).
- `GET /api/v1/leads/:leadId`, `PATCH /api/v1/leads/:leadId`, `PATCH /api/v1/leads/:leadId/status`, `POST /api/v1/leads/:leadId/notes`, `GET /api/v1/leads/:leadId/timeline`.

## Intelligent Lead Assignments (`/api/v1/lead-assignments`)
- `POST /api/v1/lead-assignments/auto` (`SUPER_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`) — Rule-based atomic assignment (`LEAST_ACTIVE`, `ROUND_ROBIN`, `WORKLOAD_BALANCED`, `SKILL_BASED`) with explanation.
- `POST /api/v1/lead-assignments/manual`, `POST /api/v1/lead-assignments/bulk`, `POST /api/v1/lead-assignments/rebalance`, `GET /api/v1/lead-assignments/eligibility`, `GET /api/v1/lead-assignments/leads/:leadId/history`.

## Calls & Telephony (`/api/v1/calls`, `/api/v1/telephony`)
- `POST /api/v1/calls` — Initiate outbound call via configured provider (`MOCK` default or `EXOTEL`).
- `GET /api/v1/calls`, `GET /api/v1/calls/:callId`, `POST /api/v1/calls/:callId/simulate-status`, `POST /api/v1/calls/:callId/sync`, `GET /api/v1/calls/:callId/recording`, `POST /api/v1/calls/:callId/outcome`.
- `GET /api/v1/telephony/provider-status`, `POST /api/v1/telephony/webhooks/:provider/status` (rate-limited & Zod-validated), `POST /api/v1/telephony/webhooks/:provider/incoming` (rate-limited, Zod-validated; `branchCode` routing requires `organizationCode`).

## Follow-ups & Tasks (`/api/v1/follow-ups`, `/api/v1/tasks`)
- `POST /api/v1/follow-ups`, `GET /api/v1/follow-ups`, `PATCH /api/v1/follow-ups/:followUpId/complete`, `PATCH /api/v1/follow-ups/:followUpId/reschedule`, `PATCH /api/v1/follow-ups/:followUpId/escalate`.
- `POST /api/v1/tasks`, `GET /api/v1/tasks`, `GET /api/v1/tasks/:taskId`, `PATCH /api/v1/tasks/:taskId`, `POST /api/v1/tasks/:taskId/comments`.

## AI Conversation Intelligence & Customer Memory (`/api/v1/conversations`, `/api/v1/customer-memory`)
- `GET /api/v1/conversations`, `POST /api/v1/conversations/calls/:callId/analyze`, `GET /api/v1/conversations/calls/:callId`.
- `GET /api/v1/customer-memory/:customerId/pre-call-brief`, `PATCH /api/v1/customer-memory/:customerId/corrections`.

## Analytics & Predictive Lead Intelligence (`/api/v1/analytics`)
- `GET /api/v1/analytics/me`, `GET /api/v1/analytics/employees/:employeeId`, `GET /api/v1/analytics/overview` (real data; `includeSimulated=true` optional).
- `GET /api/v1/analytics/leads`, `GET /api/v1/analytics/leads/:leadId` (explainable `RULE_BASED_HEURISTIC` scoring).

## Notifications, BI Reports & Audit Logs (`/api/v1/notifications`, `/api/v1/reports`, `/api/v1/audit-logs`)
- `GET /api/v1/notifications`, `GET /api/v1/notifications/unread-count`, `PATCH /api/v1/notifications/:notificationId/read`, `PATCH /api/v1/notifications/read-all`, `DELETE /api/v1/notifications/:notificationId`.
- `GET /api/v1/reports/overview`, `GET /api/v1/reports/branches`, `GET /api/v1/reports/teams`, `GET /api/v1/reports/employees`, `GET /api/v1/reports/export`.
- `GET /api/v1/audit-logs` (`SUPER_ADMIN`, `BRANCH_ADMIN`, `BRANCH_MANAGER` scoped).

## MY CONNECT Hackathon Extensions (6-Role RBAC, Asterisk PBX, WebRTC, Spreadsheets, PDF/Excel Reports)
- **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `BRANCH_MANAGER`, `TEAM_LEADER`, `TELECALLER`, `EMPLOYEE`.
- **Branches & Employees:**
  - `PATCH /api/v1/branches/:branchId/admin` (`SUPER_ADMIN` assigns Branch Admin).
  - `POST /api/v1/employees/:employeeId/reset-password` (Admin password reset with audit logging).
- **Central Telephony & Asterisk PBX (`SUPER_ADMIN` only):**
  - `GET /api/v1/telephony/config`, `PUT /api/v1/telephony/config`
  - `PATCH /api/v1/telephony/central-numbers` (strictly 2 central lines: `centralInboundNumber` and `centralOutboundNumber`)
  - `POST /api/v1/telephony/test-connection` (real ARI `/ari/asterisk/info` check)
  - `GET /api/v1/telephony/asterisk/pjsip-config` (generated WebRTC PJSIP snippet)
- **Employee Extensions & Browser WebRTC:**
  - `GET /api/v1/telephony/extensions`
  - `POST /api/v1/telephony/extensions/assign` (`SUPER_ADMIN` / `BRANCH_ADMIN`)
  - `PATCH /api/v1/telephony/extensions/:extensionId/deactivate` (`SUPER_ADMIN` / `BRANCH_ADMIN`)
  - `GET /api/v1/telephony/my-extension` (own SIP credentials + WSS info for SIP.js)
  - `POST /api/v1/calls/internal`, `PATCH /api/v1/calls/:callId/internal-status`
  - `GET /api/v1/calls/recordings/stream/:token`
- **Excel/CSV Import & Reports:**
  - `POST /api/v1/leads/import/preview` (`.csv`, `.xlsx`, `.xls` validation preview)
  - `DELETE /api/v1/leads/:leadId` (soft archive)
  - `GET /api/v1/reports/export/excel` (`.xlsx`), `GET /api/v1/reports/export/pdf` (`.pdf`)
- **Real-time WebSocket:** `ws://<host>:5000/ws?token=<JWT>` (`ws:connected`, `notification:new`, `call:incoming`, `call:status`, `lead:assigned`, `webrtc:*` signaling).
