const rawApiBase =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ||
  'http://localhost:5000/api/v1';

const deriveWsUrl = () => {
  if (import.meta.env.VITE_WS_URL) {
    return import.meta.env.VITE_WS_URL.replace(/\/$/, '');
  }
  const serverOrigin = rawApiBase.replace(/\/api\/v1$/, '');
  return `${serverOrigin.replace(/^http/, 'ws')}/ws`;
};

const rawMode: 'api' | 'mock' = import.meta.env.VITE_DATA_MODE === 'mock' ? 'mock' : 'api';

export const appEnv = {
  apiBaseUrl: rawApiBase,
  wsUrl: deriveWsUrl(),
  dataMode: rawMode,
  enableDemoCredentials:
    Boolean(import.meta.env.DEV) &&
    import.meta.env.VITE_ENABLE_DEMO_CREDENTIALS === 'true',
  demoPassword:
    import.meta.env.VITE_DEMO_PASSWORD ||
    (rawMode === 'mock' ? 'Demo@IntelliCall2026' : ''),
};

export const isMockDataMode = () => appEnv.dataMode === 'mock';
