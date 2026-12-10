export const ORGANIZATION_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  SUSPENDED: 'SUSPENDED',
});

export const ORGANIZATION_STATUS_LIST = Object.freeze(
  Object.values(ORGANIZATION_STATUS)
);

export const SUBSCRIPTION_PLANS = Object.freeze({
  TRIAL: 'TRIAL',
  STARTER: 'STARTER',
  GROWTH: 'GROWTH',
  ENTERPRISE: 'ENTERPRISE',
});

export const SUBSCRIPTION_PLAN_LIST = Object.freeze(
  Object.values(SUBSCRIPTION_PLANS)
);

export const SUBSCRIPTION_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  PAST_DUE: 'PAST_DUE',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
});

export const SUBSCRIPTION_STATUS_LIST = Object.freeze(
  Object.values(SUBSCRIPTION_STATUS)
);

export const BILLING_CYCLES = Object.freeze({
  MONTHLY: 'MONTHLY',
  ANNUAL: 'ANNUAL',
});

export const BILLING_CYCLE_LIST = Object.freeze(Object.values(BILLING_CYCLES));

export const WEEK_DAYS = Object.freeze([
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
]);
