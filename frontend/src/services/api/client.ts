import axios from 'axios';
import { appEnv } from '../../config/env';
import { normalizeApiError } from './error';

const TOKEN_STORAGE_KEY = 'intellicall_access_token';
const REMEMBER_STORAGE_KEY = 'intellicall_remember_session';

export const tokenStorage = {
  get(): string | null {
    return (
      localStorage.getItem(TOKEN_STORAGE_KEY) ||
      sessionStorage.getItem(TOKEN_STORAGE_KEY)
    );
  },
  set(token: string, remember = true) {
    this.clear();
    if (remember) {
      localStorage.setItem(REMEMBER_STORAGE_KEY, 'true');
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.setItem(REMEMBER_STORAGE_KEY, 'false');
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  },
  clear() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  },
  isRemembered(): boolean {
    return localStorage.getItem(REMEMBER_STORAGE_KEY) !== 'false';
  },
};

type UnauthorizedListener = () => void;
let unauthorizedListener: UnauthorizedListener | null = null;

export const registerUnauthorizedListener = (cb: UnauthorizedListener) => {
  unauthorizedListener = cb;
  return () => {
    unauthorizedListener = null;
  };
};

export const apiClient = axios.create({
  baseURL: appEnv.apiBaseUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalized = normalizeApiError(error);
    if (
      normalized.statusCode === 401 &&
      !error.config?.url?.includes('/auth/login') &&
      !error.config?.url?.includes('/auth/register')
    ) {
      tokenStorage.clear();
      unauthorizedListener?.();
    }
    return Promise.reject(normalized);
  }
);
