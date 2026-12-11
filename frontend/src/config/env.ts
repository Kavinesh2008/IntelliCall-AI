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

export const appEnv = {
  apiBaseUrl: rawApiBase,
  wsUrl: deriveWsUrl(),
  dataMode: (import.meta.env.VITE_DATA_MODE === 'mock' ? 'mock' : 'api') as
    | 'api'
    | 'mock',
};

export const isMockDataMode = () => appEnv.dataMode === 'mock';
