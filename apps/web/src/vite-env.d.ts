/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SERVER_URL: string;
  readonly VITE_AUTH0_DOMAIN: string;
  readonly VITE_AUTH0_CLIENT_ID: string;
  readonly VITE_AUTH0_AUDIENCE?: string;
  /** "mock" = local dev / CI only: skip Auth0 and use VITE_MOCK_TOKEN. */
  readonly VITE_AUTH_MODE?: 'mock' | 'auth0';
  readonly VITE_MOCK_TOKEN?: string;
  /** "true" in staging builds only: accept a test token injected by e2e. */
  readonly VITE_ALLOW_TEST_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
