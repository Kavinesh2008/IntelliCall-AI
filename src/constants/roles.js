export const ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  BRANCH_ADMIN: 'BRANCH_ADMIN',
  BRANCH_MANAGER: 'BRANCH_MANAGER',
  TEAM_LEADER: 'TEAM_LEADER',
  TELECALLER: 'TELECALLER',
  EMPLOYEE: 'EMPLOYEE',
});

export const ROLE_LIST = Object.freeze(Object.values(ROLES));

export const SELF_REGISTER_ROLES = Object.freeze([
  ROLES.EMPLOYEE,
  ROLES.TELECALLER,
]);

export const PRIVILEGED_ROLES = Object.freeze([
  ROLES.SUPER_ADMIN,
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
]);

export const BRANCH_SUPERVISOR_ROLES = Object.freeze([
  ROLES.SUPER_ADMIN,
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
]);

/**
 * Strict account creation hierarchy:
 * SUPER_ADMIN -> BRANCH_ADMIN -> TEAM_LEADER -> TELECALLER / EMPLOYEE
 */
export const ACCOUNT_CREATION_MATRIX = Object.freeze({
  [ROLES.SUPER_ADMIN]: Object.freeze([ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER]),
  [ROLES.BRANCH_ADMIN]: Object.freeze([ROLES.TEAM_LEADER]),
  [ROLES.TEAM_LEADER]: Object.freeze([ROLES.TELECALLER, ROLES.EMPLOYEE]),
  [ROLES.BRANCH_MANAGER]: Object.freeze([]),
  [ROLES.TELECALLER]: Object.freeze([]),
  [ROLES.EMPLOYEE]: Object.freeze([]),
});

export const canCreateRole = (actorRole, targetRole) => {
  const allowed = ACCOUNT_CREATION_MATRIX[actorRole] || [];
  return allowed.includes(targetRole);
};
