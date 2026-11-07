import { getAccessToken } from './session';

/**
 * Test-token mode uses a JWT signed by the API's test issuer (accepted by the
 * API outside production only):
 *  - VITE_AUTH_MODE=mock + VITE_MOCK_TOKEN: local dev and CI builds.
 *  - VITE_ALLOW_TEST_TOKEN=true: staging builds only; Playwright injects the
 *    token in localStorage. Production builds never set it, so this branch is
 *    compiled out and a stray localStorage value has no effect.
 */
export const TEST_TOKEN_STORAGE_KEY = 'memori:test-token';

function resolveTestToken(): string | undefined {
  if (import.meta.env.VITE_AUTH_MODE === 'mock') {
    return import.meta.env.VITE_MOCK_TOKEN;
  }
  if (import.meta.env.VITE_ALLOW_TEST_TOKEN === 'true') {
    try {
      return window.localStorage.getItem(TEST_TOKEN_STORAGE_KEY) ?? undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export const TEST_TOKEN = resolveTestToken();

/** Bearer token for API calls (test token, or the magic-link session). */
export const currentAccessToken = (): Promise<string | null> =>
  TEST_TOKEN ? Promise.resolve(TEST_TOKEN) : getAccessToken();
