/**
 * Shared API Base URL Configuration
 * Resolves backend URL consistently across all services and components.
 */

export const LOCAL_API_BASE_URL = 'http://localhost:4000';

export function isLocalhost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/**
 * Resolution order:
 * 1. Explicit VITE_API_BASE_URL from .env
 * 2. On localhost, default to http://localhost:4000
 * 3. On any other host, default to '' (same-origin / relative /api paths)
 */
export function getApiBaseUrl(): string {
  const envBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (envBaseUrl && envBaseUrl.trim()) {
    return normalizeBaseUrl(envBaseUrl);
  }
  return isLocalhost() ? LOCAL_API_BASE_URL : '';
}

/**
 * Builds a full API endpoint URL from a route path (e.g. '/api/auth/google').
 */
export function buildApiUrl(path: string, baseUrl: string = getApiBaseUrl()): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return baseUrl ? `${normalizeBaseUrl(baseUrl)}${normalizedPath}` : normalizedPath;
}
