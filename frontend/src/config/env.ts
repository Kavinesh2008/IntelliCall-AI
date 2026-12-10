export const appEnv = {
  apiBaseUrl:
    import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ||
    'http://localhost:5000/api/v1',
  dataMode: (import.meta.env.VITE_DATA_MODE === 'mock' ? 'mock' : 'api') as
    | 'api'
    | 'mock',
};

export const isMockDataMode = () => appEnv.dataMode === 'mock';
