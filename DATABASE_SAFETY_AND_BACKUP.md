# IntelliCall AI — Database Backup, Recovery & Data Safety Guide

## 1. MongoDB Atlas Backup Options
- **Continuous Cloud Backups (Atlas M10+ Dedicated Clusters):**
  - Enable Cloud Backup snapshots (hourly/daily/weekly) and Point-in-Time Recovery (PITR) oplog window for minute-level recovery.
- **M0 / M2 / M5 Shared Clusters:**
  - Use scheduled `mongodump --uri="..." --db=intelliCallDB --archive=backup-$(date).gz --gzip` to an encrypted private object store (never committed to git).

## 2. Recovery & Restoration Procedures
- Always restore backups into a **staging database** first (e.g., `intelliCallDB_restore_check`) to verify counts and integrity before switching application traffic.
- Never drop `intelliCallDB` collections to resolve schema changes.

## 3. Data & Recording Retention
- **Call Recordings:** Raw audio binaries are never stored in MongoDB. `CallRecording` retains internal references (`storageRef`) and `retentionExpiresAt` (default `90` days via `RECORDING_RETENTION_DAYS`).
- **Retention Cleanup Job:** `cleanupExpiredRecordingsJob` marks expired recordings `EXPIRED` and clears `storageRef` idempotently.
- **Audit Logs:** `AuditLog` documents are immutable (enforced by Mongoose pre-hooks blocking `update*`, `replaceOne`, and `delete*`).

## 4. Soft Deletion Policy
- **Organizations, Branches, Teams:** Blocked (`409 Conflict`) from permanent deletion when linked users or business records exist; use status deactivation (`INACTIVE` / `SUSPENDED`).
- **Employees:** Soft deactivated (`INACTIVE` / `SUSPENDED`) while incrementing `tokenVersion` to preserve historical call, lead, and audit traceability.

## 5. Safe Data Migration & Index Creation
- Run additive schema migrations (`$set` with defaults) in small batches before enforcing stricter application constraints.
- In production, build new compound indexes in the background (`autoIndex: false` or Atlas Rolling Index Builds) so large collections do not experience write locks.
- Never run `tests/integration/*.test.js` or `src/scripts/seedDevData.js` against `intelliCallDB`; `tests/helpers/testDbGuard.js` strictly enforces `*_test` database names (`intelliCallDB_test`).
