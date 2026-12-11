const DEFAULT_API_URL = 'http://localhost:5000/api';

function withoutTrailingSlash(value) {
  return String(value || '').replace(/\/+$/, '');
}

/**
 * Single source of truth for the backend API. Every service should import this
 * instead of hardcoding the host so `VITE_API_URL` works in every environment.
 */
export const API_BASE_URL = withoutTrailingSlash(
  import.meta.env.VITE_API_URL || DEFAULT_API_URL
);

/**
 * Server origin without the `/api` suffix, for assets or links that live
 * outside the API namespace.
 */
export const API_ORIGIN = API_BASE_URL.replace(/\/api$/i, '');
