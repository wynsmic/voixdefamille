/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SERVER_URL: string;
  /** "mock" = local dev / CI only: skip sign-in and use VITE_MOCK_TOKEN. */
  readonly VITE_AUTH_MODE?: 'mock';
  readonly VITE_MOCK_TOKEN?: string;
  /** "true" in staging builds only: accept a test token injected by e2e. */
  readonly VITE_ALLOW_TEST_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
