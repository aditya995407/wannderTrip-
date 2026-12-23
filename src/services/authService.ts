/**
 * Authentication Service
 * Handles communication with the backend authentication endpoints and Google Identity Services.
 */

import { AuthUser, BackendAuthResponse } from '../types/auth';
import { buildApiUrl } from '../utils/api';

const STORAGE_KEY_USER = 'totoguider_auth_user';
const STORAGE_KEY_TOKEN = 'totoguider_auth_token';
const STORAGE_KEY_BACKEND_URL = 'totoguider_backend_url';
const STORAGE_KEY_GOOGLE_CLIENT_ID = 'totoguider_google_client_id';

export const DEFAULT_BACKEND_URL = buildApiUrl('/api/auth/google');
const FALLBACK_GOOGLE_CLIENT_ID =
  '890127087063-jhof00chuhtl4tq94ofvji2j1spd4mj6.apps.googleusercontent.com';

function isValidGoogleClientId(value: string | undefined | null): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return (
    trimmed.endsWith('.apps.googleusercontent.com') &&
    !trimmed.includes('devsample.apps.googleusercontent.com')
  );
}

const envGoogleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
export const DEFAULT_GOOGLE_CLIENT_ID = isValidGoogleClientId(envGoogleClientId)
  ? envGoogleClientId.trim()
  : FALLBACK_GOOGLE_CLIENT_ID;

// --- Session Persistence ---

export function getStoredAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USER);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function getStoredAuthToken(): string | null {
  return localStorage.getItem(STORAGE_KEY_TOKEN);
}

export function saveAuthSession(user: AuthUser, token: string): void {
  try {
    localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    localStorage.setItem(STORAGE_KEY_TOKEN, token);
  } catch (err) {
    console.error('Failed to save auth session:', err);
  }
}

export function clearAuthSession(): void {
  localStorage.removeItem(STORAGE_KEY_USER);
  localStorage.removeItem(STORAGE_KEY_TOKEN);
}

// --- Configuration ---

export function getBackendApiUrl(): string {
  const saved = localStorage.getItem(STORAGE_KEY_BACKEND_URL);
  if (saved && saved.trim()) return saved.trim();
  return (import.meta.env.VITE_BACKEND_URL as string) || DEFAULT_BACKEND_URL;
}

export function setBackendApiUrl(url: string): void {
  if (!url || !url.trim()) {
    localStorage.removeItem(STORAGE_KEY_BACKEND_URL);
  } else {
    localStorage.setItem(STORAGE_KEY_BACKEND_URL, url.trim());
  }
}

export function getGoogleClientId(): string {
  const saved = localStorage.getItem(STORAGE_KEY_GOOGLE_CLIENT_ID);
  if (saved && saved.trim()) {
    if (isValidGoogleClientId(saved)) {
      return saved.trim();
    }
    localStorage.removeItem(STORAGE_KEY_GOOGLE_CLIENT_ID);
  }
  return DEFAULT_GOOGLE_CLIENT_ID;
}

export function setGoogleClientId(id: string): void {
  if (!id || !id.trim()) {
    localStorage.removeItem(STORAGE_KEY_GOOGLE_CLIENT_ID);
  } else {
    localStorage.setItem(STORAGE_KEY_GOOGLE_CLIENT_ID, id.trim());
  }
}

// --- Google ID Token Fallback Decoder ---

interface GoogleIdTokenPayload {
  sub?: string;
  name?: string;
  email?: string;
  picture?: string;
  iss?: string;
  aud?: string;
  exp?: number;
}

function decodeGoogleIdToken(credential: string): AuthUser | null {
  try {
    const parts = credential.split('.');
    if (parts.length !== 3) return null;

    const base64Url = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64Url.padEnd(base64Url.length + ((4 - (base64Url.length % 4)) % 4), '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join('')
    );
    const payload = JSON.parse(json) as GoogleIdTokenPayload;

    const validIss =
      payload.iss === 'https://accounts.google.com' ||
      payload.iss === 'accounts.google.com';
    const expectedAud = getGoogleClientId();
    const validAud = !expectedAud || payload.aud === expectedAud;
    const notExpired = !payload.exp || payload.exp * 1000 > Date.now();

    if (!validIss || !validAud || !notExpired || !payload.sub || !payload.email) {
      return null;
    }

    return {
      id: payload.sub,
      google_id: payload.sub,
      name: payload.name || payload.email.split('@')[0] || 'Traveler',
      email: payload.email,
      picture:
        payload.picture ||
        'https://lh3.googleusercontent.com/a/default-user=s96-c',
    };
  } catch {
    return null;
  }
}

// --- API Request ---

/**
 * Authenticates with user's backend server using Google credential (ID Token):
 * POST <API_BASE_URL>/api/auth/google
 * Body: { "credential": "<token_id>" }
 * If the external backend is offline/unconfigured, falls back to the Google ID token claims.
 */
export async function authenticateWithGoogleCredential(
  credential: string,
  targetUrl?: string
): Promise<{ user: AuthUser; token: string }> {
  const url = targetUrl || getBackendApiUrl();

  let response: Response | null = null;
  let backendUnavailable = false;

  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ credential }),
    });

    if (response.status === 502 || response.status === 503 || response.status === 504) {
      backendUnavailable = true;
    }
  } catch {
    backendUnavailable = true;
  }

  if (backendUnavailable) {
    const fallbackUser = decodeGoogleIdToken(credential);
    if (fallbackUser) {
      saveAuthSession(fallbackUser, credential);
      return { user: fallbackUser, token: credential };
    }
    throw new Error('Authentication server is currently unavailable.');
  }

  if (!response!.ok) {
    const errorBody = await response!.text();
    let msg = `Backend responded with HTTP ${response!.status}: ${response!.statusText}`;
    try {
      const parsed = JSON.parse(errorBody);
      if (parsed.message) msg = parsed.message;
      else if (parsed.error) msg = parsed.error;
    } catch {
      if (errorBody) msg += ` - ${errorBody}`;
    }
    throw new Error(msg);
  }

  const data: BackendAuthResponse = await response!.json();

  if (!data || data.success === false) {
    throw new Error(data?.message || 'Authentication failed on backend server.');
  }

  if (!data.token) {
    throw new Error('Backend response did not return a session token.');
  }

  let extractedUser: AuthUser | null = null;

  if (data.user) {
    const userObj = data.user as any;
    if (Array.isArray(userObj.rows) && userObj.rows.length > 0) {
      const row = userObj.rows[0];
      extractedUser = {
        id: String(row.id || '1'),
        google_id: String(row.google_id || ''),
        name: String(row.name || 'Traveler'),
        email: String(row.email || ''),
        picture: String(
          row.picture ||
            'https://lh3.googleusercontent.com/a/default-user=s96-c'
        ),
      };
    } else if (userObj.id || userObj.email) {
      extractedUser = {
        id: String(userObj.id || '1'),
        google_id: String(userObj.google_id || ''),
        name: String(userObj.name || 'Traveler'),
        email: String(userObj.email || ''),
        picture: String(
          userObj.picture ||
            'https://lh3.googleusercontent.com/a/default-user=s96-c'
        ),
      };
    }
  }

  if (!extractedUser) {
    throw new Error('User record could not be parsed from backend response.');
  }

  saveAuthSession(extractedUser, data.token);

  return {
    user: extractedUser,
    token: data.token,
  };
}
