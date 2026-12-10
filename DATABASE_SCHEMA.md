# IntelliCall AI — Database Schema (`intelliCallDB`)

## Implemented Collections

### 1. `users` (`src/models/User.model.js`)
- `employeeId` (String, uppercase, sparse), `fullName` (String, req), `email` (String, req, unique), `passwordHash` (String, req, `select: false`), `phone` (String), `role` (`SUPER_ADMIN | BRANCH_MANAGER | TEAM_LEADER | TELECALLER | EMPLOYEE`), `organizationId` (ObjectId -> `Organization`), `branchId` (ObjectId -> `Branch`), `teamId` (ObjectId -> `Team`), `designation` (String), `joiningDate` (Date), `workStatus` (`AVAILABLE | BUSY | ON_CALL | ON_BREAK | OFFLINE | ON_LEAVE`), `isAvailableForLeads` (Boolean), `maxLeadCapacity` (Number), `activeLeadCount` (Number), `skills` (`[String]`), `languages` (`[String]`), `status` (`ACTIVE | INACTIVE | SUSPENDED`), `tokenVersion` (Number), `lastLoginAt` (Date), `passwordChangedAt` (Date), `resetPasswordTokenHash` (String, `select: false`), `resetPasswordExpiresAt` (Date, `select: false`), `createdBy` (ObjectId -> `User`), `updatedBy` (ObjectId -> `User`).
- Indexes: `{ email: 1 }` unique, `{ organizationId: 1, employeeId: 1 }` partial unique, `{ organizationId: 1, branchId: 1, role: 1 }`, `{ organizationId: 1, status: 1 }`.

### 2. `organizations` (`src/models/Organization.model.js`)
- `name` (String, req), `code` (String, req, unique, uppercase), `industry` (String), `contactEmail` (String, req), `contactPhone` (String, req), `website` (String), `address` (`street`, `city`, `state`, `country`, `postalCode`), `status` (`ACTIVE | INACTIVE | SUSPENDED`), `settings` (`defaultTimezone`, `workingDays`, `workingHours`, `callRecordingEnabled`, `recordingRetentionDays`, `allowAutoLeadAssignment`, `defaultMaxLeadsPerTelecaller`), `subscription` (`plan`, `status`, `billingCycle`, `startsAt`, `endsAt`), `limits` (`maxBranches`, `maxEmployees`, `maxTeams`, `maxMonthlyCalls`), `createdBy` (ObjectId -> `User`), `updatedBy` (ObjectId -> `User`).
- Indexes: `{ code: 1 }` unique, `{ status: 1, industry: 1 }`, `{ name: 1 }`, `{ createdAt: -1 }`.

### 3. `branches` (`src/models/Branch.model.js`)
- `organizationId` (ObjectId -> `Organization`, req), `name` (String, req), `code` (String, req, uppercase), `email` (String), `phone` (String, req), `address` (`street`, `city`, `state`, `country`, `postalCode`), `managerId` (ObjectId -> `User`), `timezone` (String), `workingDays` (`[String]`), `workingHours` (`start`, `end`), `settings` (`callRecordingEnabled`, `allowAutoLeadAssignment`, `maxLeadsPerTelecaller`), `status` (`ACTIVE | INACTIVE`), `createdBy` (ObjectId -> `User`), `updatedBy` (ObjectId -> `User`).
- Indexes: `{ organizationId: 1, code: 1 }` unique, `{ organizationId: 1, status: 1 }`, `{ organizationId: 1, managerId: 1 }`, `{ organizationId: 1, name: 1 }`.

### 4. `teams` (`src/models/Team.model.js`)
- `organizationId` (ObjectId -> `Organization`, req), `branchId` (ObjectId -> `Branch`, req), `name` (String, req), `code` (String, req, uppercase), `description` (String), `teamLeaderId` (ObjectId -> `User`), `capacity` (`maxMembers`, `maxActiveLeads`), `workingDays` (`[String]`), `workingHours` (`start`, `end`), `leadDistribution` (`autoDistributionEnabled`, `strategy`: `ROUND_ROBIN | LEAST_ACTIVE | SKILL_BASED`), `status` (`ACTIVE | INACTIVE`), `createdBy` (ObjectId -> `User`), `updatedBy` (ObjectId -> `User`).
- Indexes: `{ organizationId: 1, branchId: 1, code: 1 }` unique, `{ organizationId: 1, branchId: 1, status: 1 }`, `{ organizationId: 1, teamLeaderId: 1 }`.

### 5. `customers` (`src/models/Customer.model.js`)
- `customerCode` (String, req, uppercase), `organizationId` (ObjectId -> `Organization`, req), `branchId` (ObjectId -> `Branch`, req), `assignedTo` (ObjectId -> `User`), `name` (String, req), `primaryPhone` (String, req), `normalizedPhone` (String, req), `alternatePhone` (String), `normalizedAlternatePhone` (String), `email` (String), `company` (String), `location` (String), `address` (`street`, `city`, `state`, `country`, `postalCode`), `source` (`MANUAL | WEBSITE | REFERRAL | CAMPAIGN | COLD_CALL | SOCIAL_MEDIA | CSV_IMPORT | INBOUND_CALL | OTHER`), `customerType` (`INDIVIDUAL | BUSINESS | ENTERPRISE | SMB`), `tags` (`[String]`), `preferences` (`preferredLanguage`, `preferredCallTime`, `preferredChannel`, `doNotDisturb`), `notes` (`[content, createdBy, createdAt]`), `status` (`ACTIVE | PROSPECT | CONTACTED | CONVERTED | INACTIVE | DO_NOT_CALL | ARCHIVED`), `statusHistory` (`[fromStatus, toStatus, changedBy, reason, changedAt]`), `timeline` (`[type, summary, actorId, metadata, occurredAt]`), `potentialDuplicateOf` (ObjectId -> `Customer`), `duplicateReviewStatus` (`NONE | FLAGGED | REVIEWED_NOT_DUPLICATE`), `createdBy`, `updatedBy`.
- Indexes: `{ organizationId: 1, customerCode: 1 }` unique, `{ organizationId: 1, normalizedPhone: 1 }` unique, `{ organizationId: 1, branchId: 1, status: 1 }`, `{ organizationId: 1, branchId: 1, assignedTo: 1 }`, `{ organizationId: 1, email: 1 }`, `{ organizationId: 1, duplicateReviewStatus: 1 }`, `{ organizationId: 1, createdAt: -1 }`.

### 6. `leads` (`src/models/Lead.model.js`)
- `leadCode`, `organizationId`, `branchId`, `customerId`, `title`, `source`, `category`, `priority`, `priorityScore`, `priorityExplanation`, `status` (`NEW`..`CLOSED`), `assignedTo`, `assignedTeamId`, `expectedValue`, `requiredSkills`, `preferredLanguage`, `notes`, `lastContactedAt`, `nextFollowUpAt`, `convertedAt`, `closedAt`, `statusHistory`, `timeline`.

### 7. `leadassignments` (`src/models/LeadAssignment.model.js`)
- `organizationId`, `branchId`, `leadId`, `previousAssigneeId`, `assignedTo`, `assignedBy`, `teamId`, `mode` (`AUTO | MANUAL | REBALANCE | BULK`), `strategy`, `reason`, `explanation`, `assignedAt`.

### 8. `calls` (`src/models/Call.model.js`) & 9. `callrecordings` (`src/models/CallRecording.model.js`)
- `calls`: `callCode`, `organizationId`, `branchId`, `leadId`, `customerId`, `callerId`, `direction`, `provider` (`MOCK | EXOTEL`), `isSimulated`, `providerCallSid`, `callerNumber`, `customerNumber`, `status`, `outcome`, `durationSeconds`, `recordingEnabled`, `recordingId`, `webhookEvents`.
- `callrecordings`: `organizationId`, `branchId`, `callId` (unique), `provider`, `isSimulated`, `providerRecordingSid`, `storageProvider`, `storageRef` (`select: false`), `durationSeconds`, `status`, `consentRecorded`, `retentionExpiresAt`.

### 10. `followups` (`src/models/FollowUp.model.js`) & 11. `tasks` (`src/models/Task.model.js`)
- `followups`: `organizationId`, `branchId`, `leadId`, `customerId`, `callId`, `assignedTo`, `scheduledAt`, `completedAt`, `priority`, `status`, `outcome`, `notes`, `escalatedTo`, `dedupeKey` (unique partial).
- `tasks`: `organizationId`, `branchId`, `assignedTo`, `createdBy`, `relatedLeadId`, `relatedCustomerId`, `relatedCallId`, `title`, `description`, `priority`, `dueDate`, `status`, `completedAt`, `comments`.

### 12. `callanalyses` (`src/models/CallAnalysis.model.js`) & 13. `customermemories` (`src/models/CustomerMemory.model.js`)
- `callanalyses`: `organizationId`, `branchId`, `callId` (unique), `customerId`, `leadId`, `status` (`PENDING | PROCESSING | COMPLETED | FAILED`), `provider`, `transcript`, `summary`, `sentiment`, `intent`, `objections`, `requirements`, `promisedActions`, `recommendedNextAction`, `retryCount`, `lastError`.
- `customermemories`: `organizationId`, `branchId`, `customerId` (unique), `lastInteractionAt`, `recentSummaries`, `requirements`, `preferences`, `objections`, `commitments`, `previousOutcomes`, `pendingActions`, `corrections`.

### 14. `performancesnapshots` (`src/models/PerformanceSnapshot.model.js`), 15. `notifications` (`src/models/Notification.model.js`), 16. `auditlogs` (`src/models/AuditLog.model.js`)
- `performancesnapshots`: `organizationId`, `branchId`, `teamId`, `userId`, `periodType`, `periodStart`, `periodEnd`, `includeSimulated`, `metrics`.
- `notifications`: `organizationId`, `branchId`, `recipientId`, `type`, `title`, `message`, `entityType`, `entityId`, `isRead`, `readAt`, `dedupeKey`.
- `auditlogs`: immutable (`pre` hooks reject updates/deletes); `organizationId`, `branchId`, `actorId`, `actorRole`, `action`, `entityType`, `entityId`, `ipAddress`, `userAgent`, `metadata` (redacted).
