import { validateEnv } from './env';

const base = {
  POSTGRES_URL: 'postgresql://u:p@localhost:5432/db',
};
const prod = {
  ...base,
  AUTH_JWT_SECRET: 'x'.repeat(32),
  NODE_ENV: 'production',
  MAIL_TRANSPORT: 'ses',
  PAYMENT_PROVIDER: 'stripe',
  STRIPE_SECRET_KEY: 'sk_test_x',
  STRIPE_WEBHOOK_SECRET: 'whsec_x',
  WEB_APP_URL: 'https://app.memori.test',
  JOB_QUEUE_DRIVER: 'sqs',
  JOBS_QUEUE_URL: 'https://sqs.eu-west-3.amazonaws.com/1/jobs',
  JOBS_DLQ_URL: 'https://sqs.eu-west-3.amazonaws.com/1/jobs-dlq',
};

describe('validateEnv', () => {
  it('applies defaults and splits CORS origins', () => {
    const env = validateEnv({
      ...base,
      CORS_ORIGINS: 'https://a.test, https://b.test',
    });
    expect(env.SERVER_PORT).toBe(3002);
    expect(env).toMatchObject({
      DB_POOL_MAX: 10,
      DB_CONNECTION_TIMEOUT_MS: 5_000,
      DB_STATEMENT_TIMEOUT_MS: 15_000,
    });
    expect(env.CORS_ORIGINS).toEqual(['https://a.test', 'https://b.test']);
  });

  it('fails fast when a required variable is missing', () => {
    expect(() => validateEnv({ ...base, POSTGRES_URL: undefined })).toThrow(/POSTGRES_URL/);
  });

  it('refuses the test token issuer in production', () => {
    expect(() =>
      validateEnv({
        ...prod,
        AUTH_TEST_PUBLIC_KEY: 'pem',
      }),
    ).toThrow(/never be enabled in production/);
  });

  it('accepts a complete production configuration', () => {
    expect(validateEnv(prod).MAIL_TRANSPORT).toBe('ses');
  });

  it('requires a strong session signing secret, mandatory once deployed', () => {
    expect(() => validateEnv({ ...base, AUTH_JWT_SECRET: 'short' })).toThrow(/AUTH_JWT_SECRET/);
    expect(() => validateEnv({ ...base, NODE_ENV: 'staging' })).toThrow(/AUTH_JWT_SECRET/);
    expect(validateEnv(base).AUTH_JWT_SECRET.length).toBeGreaterThanOrEqual(32);
  });

  it('refuses a fake payment provider once production checkout is open', () => {
    expect(() =>
      validateEnv({ ...prod, CHECKOUT_ENABLED: 'true', PAYMENT_PROVIDER: 'fake' }),
    ).toThrow(/PAYMENT_PROVIDER/);
    expect(() => validateEnv({ ...prod, STRIPE_SECRET_KEY: undefined })).toThrow(
      /STRIPE_SECRET_KEY/,
    );
  });

  it('refuses log-only email and http sign-in links in production', () => {
    expect(() => validateEnv({ ...prod, MAIL_TRANSPORT: 'log' })).toThrow(/MAIL_TRANSPORT/);
    expect(() => validateEnv({ ...prod, MAIL_TRANSPORT: 'disabled' })).toThrow(/MAIL_TRANSPORT/);
    expect(() => validateEnv({ ...prod, NODE_ENV: 'staging', MAIL_TRANSPORT: 'log' })).toThrow(
      /local dev and tests only/,
    );
    expect(() => validateEnv({ ...prod, WEB_APP_URL: 'http://app.test' })).toThrow(/WEB_APP_URL/);
  });

  it('accepts the test token issuer outside production and maps the legacy name', () => {
    const env = validateEnv({
      ...base,
      NODE_ENV: 'staging',
      AUTH_JWT_SECRET: 'x'.repeat(32),
      MAIL_TRANSPORT: 'disabled',
      JOB_QUEUE_DRIVER: 'sqs',
      JOBS_QUEUE_URL: prod.JOBS_QUEUE_URL,
      JOBS_DLQ_URL: prod.JOBS_DLQ_URL,
      AUTH_MOCK_PUBLIC_KEY_PATH: '/k.pub',
    });
    expect(env.AUTH_TEST_PUBLIC_KEY).toBe('/k.pub');
  });

  it('requires durable jobs (sqs with both queue URLs) in deployed environments', () => {
    expect(() => validateEnv({ ...prod, JOB_QUEUE_DRIVER: 'memory' })).toThrow(/JOB_QUEUE_DRIVER/);
    expect(() => validateEnv({ ...prod, JOBS_DLQ_URL: undefined })).toThrow(/JOBS_DLQ_URL/);
    expect(validateEnv(base).JOB_QUEUE_DRIVER).toBe('memory');
  });
});
