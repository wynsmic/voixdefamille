import { execSync } from 'child_process';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { exportPKCS8, exportSPKI, generateKeyPair } from 'jose';

export const TEST_DB_URL =
  process.env.TEST_POSTGRES_URL ?? 'postgresql://memori:memori@localhost:5433/memori_test';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', 'db', 'postgres']);

/**
 * Guard rail: this setup wipes the target database. Refuse anything that is
 * not a local database whose name ends with `_test`, whatever the env says.
 */
function assertThrowawayDatabase(url: URL) {
  const dbName = url.pathname.replace(/^\//, '');
  if (!LOCAL_HOSTS.has(url.hostname) || !dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to reset ${url.hostname}/${dbName}: integration tests only run on a local *_test database`,
    );
  }
}

/**
 * Recreates the dedicated test database from the migration history (which
 * also proves migrations apply cleanly on an empty database) and creates a
 * throwaway token keypair for the run.
 */
export default async function globalSetup() {
  const url = new URL(TEST_DB_URL);
  assertThrowawayDatabase(url);
  const dbName = url.pathname.slice(1);

  const adminUrl = new URL(TEST_DB_URL);
  adminUrl.pathname = '/postgres';
  const admin = new PrismaClient({
    adapter: new PrismaPg({ connectionString: adminUrl.toString() }),
  });
  const exists = await admin.$queryRaw<
    unknown[]
  >`SELECT 1 FROM pg_database WHERE datname = ${dbName}`;
  if (exists.length === 0) await admin.$executeRawUnsafe(`CREATE DATABASE "${dbName}"`);
  await admin.$disconnect();

  const test = new PrismaClient({ adapter: new PrismaPg({ connectionString: TEST_DB_URL }) });
  await test.$executeRawUnsafe('DROP SCHEMA IF EXISTS public CASCADE');
  await test.$executeRawUnsafe('CREATE SCHEMA public');
  await test.$disconnect();

  execSync('npx prisma migrate deploy', {
    cwd: `${__dirname}/../..`,
    env: { ...process.env, POSTGRES_URL: TEST_DB_URL },
    stdio: 'pipe',
  });

  const { publicKey, privateKey } = await generateKeyPair('RS256', {
    extractable: true,
  });
  process.env.TEST_JWT_PUBLIC_KEY = await exportSPKI(publicKey);
  process.env.TEST_JWT_PRIVATE_KEY = await exportPKCS8(privateKey);
}
