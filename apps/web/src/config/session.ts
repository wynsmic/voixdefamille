import axios from 'axios';
import { API_BASE } from './api';

/**
 * Magic-link session (docs/adr/0005-magic-link-identity.md): a short access
 * token plus a rotating refresh token, kept in localStorage until the web app
 * and the API share a registrable domain (then: HttpOnly cookie).
 */
export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms. */
  expiresAt: number;
}

interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export const SESSION_STORAGE_KEY = 'memori:session';
/** Refresh a little before expiry to absorb clock skew and latency. */
const EXPIRY_MARGIN_MS = 60_000;

// No interceptors here: these calls must not recurse into token refresh.
const authApi = axios.create({ baseURL: API_BASE });

export function loadSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as StoredSession) : null;
    return parsed?.accessToken && parsed.refreshToken ? parsed : null;
  } catch {
    return null;
  }
}

export function saveSession(tokens: TokenResponse, now = Date.now()): StoredSession {
  const session = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: now + tokens.expiresIn * 1000,
  };
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Private mode / storage disabled: the session lasts for this page only.
  }
  return session;
}

export function clearSession(): void {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function requestMagicLink(input: {
  email: string;
  firstname?: string;
  lastname?: string;
  redirectPath?: string;
}): Promise<void> {
  await authApi.post('/auth/magic-link', input);
}

export async function verifyMagicLink(
  token: string,
): Promise<{ session: StoredSession; redirectPath: string | null }> {
  const { data } = await authApi.post<TokenResponse & { redirectPath: string | null }>(
    '/auth/magic-link/verify',
    { token },
  );
  return { session: saveSession(data), redirectPath: data.redirectPath };
}

let inflightRefresh: Promise<StoredSession | null> | null = null;

/**
 * One refresh at a time across all tabs (Web Locks), and within a tab (shared
 * promise): presenting an already rotated token would revoke the session.
 */
export function refreshSession(rejectedAccessToken?: string): Promise<StoredSession | null> {
  inflightRefresh ??= withRefreshLock(() => doRefresh(rejectedAccessToken)).finally(() => {
    inflightRefresh = null;
  });
  return inflightRefresh;
}

function withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks ? (locks.request('memori:refresh', fn) as Promise<T>) : fn();
}

async function doRefresh(rejectedAccessToken?: string): Promise<StoredSession | null> {
  const before = loadSession();
  if (!before) return null;
  // Another tab may have refreshed while this one waited for the lock.
  const fresh = before.expiresAt - EXPIRY_MARGIN_MS > Date.now();
  if (fresh && before.accessToken !== rejectedAccessToken) return before;
  try {
    const { data } = await authApi.post<TokenResponse>('/auth/refresh', {
      refreshToken: before.refreshToken,
    });
    return saveSession(data);
  } catch (err) {
    // Only a refusal ends the session; network errors and 5xx keep it for a retry.
    if ((err as { response?: { status?: number } }).response?.status === 401) {
      if (loadSession()?.refreshToken === before.refreshToken) clearSession();
      return null;
    }
    throw err;
  }
}

/** A valid access token, refreshed when about to expire; null when signed out. */
export async function getAccessToken(now = Date.now()): Promise<string | null> {
  const session = loadSession();
  if (!session) return null;
  if (session.expiresAt - EXPIRY_MARGIN_MS > now) return session.accessToken;
  return (await refreshSession())?.accessToken ?? null;
}

export async function logoutSession(): Promise<void> {
  const session = loadSession();
  clearSession();
  if (session)
    await authApi.post('/auth/logout', { refreshToken: session.refreshToken }).catch(() => {});
}
