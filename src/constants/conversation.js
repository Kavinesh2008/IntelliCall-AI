export const ANALYSIS_STATUS = Object.freeze({
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
});

export const ANALYSIS_STATUS_LIST = Object.freeze(
  Object.values(ANALYSIS_STATUS)
);

export const SENTIMENT_VALUES = Object.freeze({
  POSITIVE: 'POSITIVE',
  NEUTRAL: 'NEUTRAL',
  NEGATIVE: 'NEGATIVE',
  MIXED: 'MIXED',
});

export const SENTIMENT_LIST = Object.freeze(Object.values(SENTIMENT_VALUES));
