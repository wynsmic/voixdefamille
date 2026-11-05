import React from 'react';
import { Auth0Provider, useAuth0 } from '@auth0/auth0-react';

/**
 * Test-token mode bypasses Auth0 and uses a JWT signed by the API's test
 * issuer (accepted by the API outside production only):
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

function decodeClaims(token: string): { sub?: string; email?: string } {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(window.atob(payload));
  } catch {
    return {};
  }
}

const TEST_TOKEN = resolveTestToken();

const testAuth = TEST_TOKEN
  ? ({
      isAuthenticated: true,
      isLoading: false,
      error: undefined,
      user: {
        sub: decodeClaims(TEST_TOKEN).sub ?? 'mock|localdev',
        email: decodeClaims(TEST_TOKEN).email ?? 'dev@local.test',
        given_name: 'Local',
        family_name: 'Dev',
        phone_number: '',
      },
      getAccessTokenSilently: async () => TEST_TOKEN,
      loginWithRedirect: async () => {},
      logout: () => {},
    } as unknown as ReturnType<typeof useAuth0>)
  : undefined;

export const useAuth = (testAuth ? () => testAuth : useAuth0) as typeof useAuth0;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  testAuth ? (
    <>{children}</>
  ) : (
    <Auth0Provider
      domain={import.meta.env.VITE_AUTH0_DOMAIN}
      clientId={import.meta.env.VITE_AUTH0_CLIENT_ID}
      authorizationParams={{
        redirect_uri: window.location.origin,
        audience: import.meta.env.VITE_AUTH0_AUDIENCE ?? 'SupApi',
      }}
    >
      {children}
    </Auth0Provider>
  );
