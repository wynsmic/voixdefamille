import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma 7 no longer loads .env: do it for local CLI use. Deployed environments
// inject real variables (the container entrypoint builds POSTGRES_URL).
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'src/prisma/schema.prisma',
  migrations: {
    path: 'src/prisma/migrations',
    seed: 'node dist/prisma/seed.js',
  },
  datasource: {
    // `prisma generate` must work without a database (CI, Docker build): commands that
    // really connect fail with an explicit host name when the variable is missing.
    url: process.env.POSTGRES_URL ?? 'postgresql://POSTGRES_URL-is-not-set@invalid:5432/missing',
    // Only needed by `migrate dev` / `db:drift`; optional elsewhere.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
