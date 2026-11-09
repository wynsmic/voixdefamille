import { z } from 'zod';

/**
 * Single source of truth for runtime configuration.
 * The app refuses to boot on invalid config (fail fast > fail at 3am).
 */
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    SERVER_PORT: z.coerce.number().int().positive().default(3002),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    /** api: HTTP only · worker: background work only · all: both (local dev, single-task MVP). */
    APP_ROLE: z.enum(['api', 'worker', 'all']).default('all'),
    OUTBOX_RELAY_INTERVAL_MS: z.coerce.number().int().min(100).default(1_000),
    /** memory: jobs in this process, lost on restart (local dev, tests) · sqs: durable (deployed). */
    JOB_QUEUE_DRIVER: z.enum(['memory', 'sqs']).default('memory'),
    JOBS_QUEUE_URL: z.string().url().optional(),
    JOBS_DLQ_URL: z.string().url().optional(),
    POSTGRES_URL: z.string().url(),
    /** pg pool: size per process and how long a request may wait for a connection or run a statement. */
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    DB_CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(100).default(5_000),
    DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(100).default(15_000),
    /** Comma-separated list of allowed browser origins. */
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000')
      .transform((v) =>
        v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    /**
     * Signs session access tokens (HS256). Secrets Manager in deployed envs;
     * a fixed dev value is used locally when unset.
     */
    AUTH_JWT_SECRET: z.string().min(32, 'must be at least 32 characters').optional(),
    AUTH_ISSUER: z.string().default('voixdefamille-api'),
    /** Audience of access tokens, shared with the test issuer. */
    AUTH_AUDIENCE: z.string().default('voixdefamille'),
    /** Base URL of the web app, used to build sign-in links. */
    WEB_APP_URL: z.string().url().default('http://localhost:3000'),
    /**
     * "log": keeps mails in memory and logs them (sign-in links included) — local dev and tests only.
     * "disabled": drops mails (deployed env without a verified sender).
     */
    MAIL_TRANSPORT: z.enum(['log', 'ses', 'disabled']).default('log'),
    MAIL_FROM: z.string().min(3).default('Voix de Famille <no-reply@voixdefamille.local>'),
    /** Taking orders requires the reviewed CGV: off until the founder opens sales. */
    CHECKOUT_ENABLED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    PAYMENT_PROVIDER: z.enum(['fake', 'stripe']).default('fake'),
    STRIPE_SECRET_KEY: z.string().optional(),
    /** Signing secret of the Stripe webhook endpoint (whsec_…). */
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
    /** Requires accepting the terms URL configured in the Stripe dashboard. */
    STRIPE_REQUIRE_TERMS: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    /**
     * Optional second token issuer for local dev, CI and staging e2e.
     * PEM-encoded SPKI public key (or a path to one). Forbidden in production.
     */
    AUTH_TEST_PUBLIC_KEY: z.string().optional(),
    AUTH_TEST_ISSUER: z.string().default('https://memori.test/'),
  })
  .superRefine((env, ctx) => {
    const deployed = env.NODE_ENV === 'staging' || env.NODE_ENV === 'production';
    if (deployed && !env.AUTH_JWT_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['AUTH_JWT_SECRET'],
        message: 'Required in deployed environments',
      });
    }
    if (deployed && env.MAIL_TRANSPORT === 'log') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MAIL_TRANSPORT'],
        message: 'The log transport prints live sign-in links: local dev and tests only',
      });
    }
    if (env.JOB_QUEUE_DRIVER === 'sqs') {
      for (const key of ['JOBS_QUEUE_URL', 'JOBS_DLQ_URL'] as const) {
        if (!env[key]) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: 'Required when JOB_QUEUE_DRIVER=sqs',
          });
        }
      }
    } else if (deployed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JOB_QUEUE_DRIVER'],
        message: 'Deployed environments need durable jobs (sqs)',
      });
    }
    if (env.PAYMENT_PROVIDER === 'stripe') {
      const expected = {
        STRIPE_SECRET_KEY: /^(sk|rk)_/,
        STRIPE_WEBHOOK_SECRET: /^whsec_/,
      } as const;
      for (const key of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'] as const) {
        if (!env[key] || !expected[key].test(env[key])) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: 'Required when PAYMENT_PROVIDER=stripe (a real Stripe key, not a placeholder)',
          });
        }
      }
    }
    if (env.NODE_ENV !== 'production') return;
    if (env.CHECKOUT_ENABLED && !env.STRIPE_REQUIRE_TERMS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['STRIPE_REQUIRE_TERMS'],
        message: 'Production checkout requires accepting the CGV',
      });
    }
    if (env.CHECKOUT_ENABLED && env.PAYMENT_PROVIDER !== 'stripe') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['PAYMENT_PROVIDER'],
        message: 'Production checkout takes real payments (stripe)',
      });
    }
    if (env.AUTH_TEST_PUBLIC_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['AUTH_TEST_PUBLIC_KEY'],
        message: 'Test token issuer must never be enabled in production',
      });
    }
    if (env.MAIL_TRANSPORT !== 'ses') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MAIL_TRANSPORT'],
        message: 'Production must send real email (ses)',
      });
    }
    if (!env.WEB_APP_URL.startsWith('https://')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['WEB_APP_URL'],
        message: 'Sign-in links must use https in production',
      });
    }
  });

const DEV_JWT_SECRET = 'local-dev-only-signing-secret-not-for-deployed-envs';

export type Env = Omit<z.infer<typeof envSchema>, 'AUTH_JWT_SECRET'> & { AUTH_JWT_SECRET: string };

/** Backward compatibility with the pre-monorepo variable name. */
function withLegacyAliases(raw: Record<string, unknown>): Record<string, unknown> {
  if (!raw.AUTH_TEST_PUBLIC_KEY && raw.AUTH_MOCK_PUBLIC_KEY_PATH) {
    return { ...raw, AUTH_TEST_PUBLIC_KEY: raw.AUTH_MOCK_PUBLIC_KEY_PATH };
  }
  return raw;
}

export function validateEnv(raw: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(withLegacyAliases(raw));
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid configuration: ${issues}`);
  }
  return { ...parsed.data, AUTH_JWT_SECRET: parsed.data.AUTH_JWT_SECRET ?? DEV_JWT_SECRET };
}
