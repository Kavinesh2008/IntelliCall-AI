import { connectDB, disconnectDB } from '../config/db.js';
import { validateEnv } from '../config/env.js';
import { ROLES, ROLE_LIST } from '../constants/roles.js';
import { User } from '../models/User.model.js';

/**
 * Safe inspection & non-destructive migration utility for Part 10:
 * - Identifies demo accounts, duplicate normalized emails, missing org/branch/team links,
 *   and invalid role assignments.
 * - Normalizes missing invitationStatus/emailVerified fields for existing active accounts.
 * - Never deletes real users or promotes arbitrary users to SUPER_ADMIN.
 */
const runMigration = async () => {
  validateEnv();
  await connectDB();

  const users = await User.find({}).lean();
  const report = {
    totalUsersScanned: users.length,
    demoAccountsDetected: [],
    duplicateEmailsDetected: [],
    missingOrganizationLinks: [],
    missingBranchLinks: [],
    missingTeamLinks: [],
    invalidRoles: [],
    normalizedFieldsUpdated: 0,
  };

  const emailBuckets = new Map();

  for (const user of users) {
    const normEmail = String(user.email || '').trim().toLowerCase();
    if (!emailBuckets.has(normEmail)) emailBuckets.set(normEmail, []);
    emailBuckets.get(normEmail).push(user._id.toString());

    if (
      user.isDemoAccount ||
      normEmail.endsWith('.demo') ||
      normEmail.endsWith('@intellicall.local')
    ) {
      report.demoAccountsDetected.push({
        id: user._id.toString(),
        email: normEmail,
        role: user.role,
        isDemoAccount: Boolean(user.isDemoAccount),
      });
    }

    if (!ROLE_LIST.includes(user.role)) {
      report.invalidRoles.push({ id: user._id.toString(), email: normEmail, role: user.role });
    }

    if (!user.organizationId) {
      report.missingOrganizationLinks.push({ id: user._id.toString(), email: normEmail, role: user.role });
    }

    if (
      user.role !== ROLES.SUPER_ADMIN &&
      !user.branchId
    ) {
      report.missingBranchLinks.push({ id: user._id.toString(), email: normEmail, role: user.role });
    }

    if (
      (user.role === ROLES.TEAM_LEADER || user.role === ROLES.TELECALLER) &&
      !user.teamId
    ) {
      report.missingTeamLinks.push({ id: user._id.toString(), email: normEmail, role: user.role });
    }

    const updates = {};
    if (!user.invitationStatus) {
      updates.invitationStatus = 'ACCEPTED';
    }
    if (user.emailVerified === undefined) {
      updates.emailVerified = true;
    }
    if (Object.keys(updates).length > 0) {
      await User.updateOne({ _id: user._id }, { $set: updates });
      report.normalizedFieldsUpdated += 1;
    }
  }

  for (const [email, ids] of emailBuckets.entries()) {
    if (ids.length > 1) {
      report.duplicateEmailsDetected.push({ email, ids });
    }
  }

  console.log('[MIGRATION_REPORT]', JSON.stringify(report, null, 2));
  await disconnectDB();
};

runMigration().catch((err) => {
  console.error('[MIGRATION_ERROR]', err.message);
  process.exit(1);
});
