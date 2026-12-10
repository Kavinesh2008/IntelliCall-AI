export const FOLLOWUP_STATUS = Object.freeze({
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  RESCHEDULED: 'RESCHEDULED',
  OVERDUE: 'OVERDUE',
  CANCELLED: 'CANCELLED',
});

export const FOLLOWUP_STATUS_LIST = Object.freeze(
  Object.values(FOLLOWUP_STATUS)
);

export const FOLLOWUP_PRIORITY = Object.freeze({
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  URGENT: 'URGENT',
});

export const FOLLOWUP_PRIORITY_LIST = Object.freeze(
  Object.values(FOLLOWUP_PRIORITY)
);
