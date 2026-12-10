export const TEAM_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
});

export const TEAM_STATUS_LIST = Object.freeze(Object.values(TEAM_STATUS));

export const TEAM_DISTRIBUTION_STRATEGIES = Object.freeze({
  ROUND_ROBIN: 'ROUND_ROBIN',
  LEAST_ACTIVE: 'LEAST_ACTIVE',
  SKILL_BASED: 'SKILL_BASED',
});

export const TEAM_DISTRIBUTION_STRATEGY_LIST = Object.freeze(
  Object.values(TEAM_DISTRIBUTION_STRATEGIES)
);
