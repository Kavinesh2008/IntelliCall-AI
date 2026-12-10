import axios from 'axios';
import type { ApiValidationDetail } from '../../types/api';

export class NormalizedApiError extends Error {
  statusCode: number;
  errors: ApiValidationDetail[];
  isNetworkError: boolean;

  constructor(
    message: string,
    statusCode = 500,
    errors: ApiValidationDetail[] = [],
    isNetworkError = false
  ) {
    super(message);
    this.name = 'NormalizedApiError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.isNetworkError = isNetworkError;
  }
}

export const normalizeApiError = (error: unknown): NormalizedApiError => {
  if (error instanceof NormalizedApiError) return error;

  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return new NormalizedApiError(
        'Cannot reach the IntelliCall AI backend server. Ensure Express is running or switch VITE_DATA_MODE=mock for demo mode.',
        0,
        [],
        true
      );
    }

    const status = error.response.status;
    const payload = error.response.data as
      | { message?: string; errors?: ApiValidationDetail[] }
      | undefined;
    const details = Array.isArray(payload?.errors) ? payload.errors : [];
    const baseMessage =
      payload?.message ||
      (status === 401
        ? 'Your session has expired. Please sign in again.'
        : status === 403
          ? 'You do not have permission to perform this action.'
          : status === 429
            ? 'Too many requests. Please wait a moment and try again.'
            : `Request failed with status ${status}`);

    return new NormalizedApiError(baseMessage, status, details, false);
  }

  if (error instanceof Error) {
    return new NormalizedApiError(error.message, 500, [], false);
  }

  return new NormalizedApiError('An unexpected error occurred', 500, [], false);
};
