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
    POSTGRES_URL: z.string().url(),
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
    AUTH0_ISSUER: z.string().url(),
    AUTH0_AUDIENCE: z.string().min(1),
    /**
     * Optional second token issuer for local dev, CI and staging e2e.
     * PEM-encoded SPKI public key (or a path to one). Forbidden in production.
     */
    AUTH_TEST_PUBLIC_KEY: z.string().optional(),
    AUTH_TEST_ISSUER: z.string().default('https://memori.test/'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.AUTH_TEST_PUBLIC_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['AUTH_TEST_PUBLIC_KEY'],
        message: 'Test token issuer must never be enabled in production',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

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
  return parsed.data;
}
