import { validateEnv } from './env';

const base = {
  POSTGRES_URL: 'postgresql://u:p@localhost:5432/db',
  AUTH0_ISSUER: 'https://tenant.eu.auth0.com/',
  AUTH0_AUDIENCE: 'SupApi',
};

describe('validateEnv', () => {
  it('applies defaults and splits CORS origins', () => {
    const env = validateEnv({
      ...base,
      CORS_ORIGINS: 'https://a.test, https://b.test',
    });
    expect(env.SERVER_PORT).toBe(3002);
    expect(env.CORS_ORIGINS).toEqual(['https://a.test', 'https://b.test']);
  });

  it('fails fast when a required variable is missing', () => {
    expect(() => validateEnv({ ...base, POSTGRES_URL: undefined })).toThrow(/POSTGRES_URL/);
  });

  it('refuses the test token issuer in production', () => {
    expect(() =>
      validateEnv({
        ...base,
        NODE_ENV: 'production',
        AUTH_TEST_PUBLIC_KEY: 'pem',
      }),
    ).toThrow(/never be enabled in production/);
  });

  it('accepts the test token issuer outside production and maps the legacy name', () => {
    const env = validateEnv({
      ...base,
      NODE_ENV: 'staging',
      AUTH_MOCK_PUBLIC_KEY_PATH: '/k.pub',
    });
    expect(env.AUTH_TEST_PUBLIC_KEY).toBe('/k.pub');
  });
});
