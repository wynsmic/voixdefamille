import axios from 'axios';
import { API_BASE } from './api';

/**
 * Magic-link session (docs/adr/0005-magic-link-identity.md).
 * - Access token (1 h) kept in memory only.
 * - Refresh token in an HttpOnly cookie set by the API: never readable by scripts.
 * - A non-sensitive flag remembers that this browser signed in, to avoid a useless refresh call.
 */
export interface MemorySession {
  accessToken: string;
  /** Epoch ms. */
  expiresAt: number;
}

interface TokenResponse {
  accessToken: string;
  expiresIn: number;
}

const SIGNED_IN_FLAG = 'vdf:signed-in';
/** Refresh a little before expiry to absorb clock skew and latency. */
const EXPIRY_MARGIN_MS = 60_000;

// No interceptors here: these calls must not recurse into token refresh.
const authApi = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: { 'X-Vdf-Csrf': '1' },
});

let current: MemorySession | null = null;

function setFlag(on: boolean) {
  try {
    if (on) window.localStorage.setItem(SIGNED_IN_FLAG, '1');
    else window.localStorage.removeItem(SIGNED_IN_FLAG);
  } catch {
    // storage unavailable: the session still works for this page
  }
}

export function hasSignedIn(): boolean {
  try {
    return window.localStorage.getItem(SIGNED_IN_FLAG) === '1';
  } catch {
    return false;
  }
}

function remember(tokens: TokenResponse, now = Date.now()): MemorySession {
  current = { accessToken: tokens.accessToken, expiresAt: now + tokens.expiresIn * 1000 };
  setFlag(true);
  return current;
}

export function clearSession(): void {
  current = null;
  setFlag(false);
}

/** Another tab signed out (it removed the flag): forget the in-memory token here too. */
export function onSignedOutElsewhere(listener: () => void): () => void {
  const handler = (e: StorageEvent) => {
    if (e.key === SIGNED_IN_FLAG && e.newValue === null) {
      current = null;
      listener();
    }
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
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
): Promise<{ session: MemorySession; redirectPath: string | null }> {
  const { data } = await authApi.post<TokenResponse & { redirectPath: string | null }>(
    '/auth/magic-link/verify',
    { token },
  );
  return { session: remember(data), redirectPath: data.redirectPath };
}

let inflightRefresh: Promise<MemorySession | null> | null = null;

/**
 * One refresh at a time across tabs (Web Locks) and within a tab (shared promise). The cookie is
 * shared by all tabs, so each refresh presents the latest token.
 */
export function refreshSession(): Promise<MemorySession | null> {
  inflightRefresh ??= withRefreshLock(doRefresh).finally(() => {
    inflightRefresh = null;
  });
  return inflightRefresh;
}

function withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks ? (locks.request('memori:refresh', fn) as Promise<T>) : fn();
}

async function doRefresh(): Promise<MemorySession | null> {
  try {
    const { data } = await authApi.post<TokenResponse>('/auth/refresh');
    return remember(data);
  } catch (err) {
    // Only a refusal ends the session; network errors and 5xx keep it for a retry.
    if ((err as { response?: { status?: number } }).response?.status === 401) {
      clearSession();
      return null;
    }
    throw err;
  }
}

/** A valid access token, refreshed when missing or about to expire; null when signed out. */
export async function getAccessToken(now = Date.now()): Promise<string | null> {
  if (current && current.expiresAt - EXPIRY_MARGIN_MS > now) return current.accessToken;
  if (!current && !hasSignedIn()) return null;
  return (await refreshSession())?.accessToken ?? null;
}

export async function logoutSession(): Promise<void> {
  clearSession();
  await authApi.post('/auth/logout').catch(() => {});
}
