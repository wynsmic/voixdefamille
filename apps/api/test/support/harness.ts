import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { importPKCS8, SignJWT } from 'jose';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { validateEnv } from '../../src/config/env';
import { PrismaService } from '../../src/prisma/prisma.service';
import { SQS_CLIENT } from '../../src/shared/messaging/sqs-job-queue';
import { TEST_DB_URL } from './global-setup';
import type { LogMailer } from '../../src/modules/identity/adapters/mail/log.mailer';
import { MAILER, type MailMessage } from '../../src/modules/identity/domain/sign-in';

const ISSUER = 'https://memori.test/';
const AUDIENCE = 'voixdefamille';

export interface Harness {
  app: INestApplication;
  prisma: PrismaService;
  /** Mails sent through the log transport (most recent last). */
  outbox: () => MailMessage[];
  http: () => ReturnType<typeof request>;
  tokenFor: (sub: string, email?: string) => Promise<string>;
  /** Creates (or returns) a synced user and their bearer token. */
  signUp: (sub: string, profile?: { phone?: string }) => Promise<{ token: string; userId: string }>;
  reset: () => Promise<void>;
  close: () => Promise<void>;
}

export interface HarnessOptions {
  /** Extra environment variables (e.g. the SQS job queue driver). */
  env?: Record<string, string>;
  /** Replaces the AWS SQS client (tests/support/fake-sqs). */
  sqs?: unknown;
}

export async function createHarness(options: HarnessOptions = {}): Promise<Harness> {
  const env = validateEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    POSTGRES_URL: TEST_DB_URL,
    AUTH_JWT_SECRET: 'integration-tests-signing-secret-0123456789',
    AUTH_AUDIENCE: AUDIENCE,
    WEB_APP_URL: 'http://web.test',
    MAIL_TRANSPORT: 'log',
    // Tests drive the outbox relay explicitly.
    APP_ROLE: 'api',
    CHECKOUT_ENABLED: 'true',
    PAYMENT_PROVIDER: 'fake',
    AUTH_TEST_PUBLIC_KEY: process.env.TEST_JWT_PUBLIC_KEY,
    AUTH_TEST_ISSUER: ISSUER,
    ...options.env,
  });
  // Prisma reads the URL from the environment.
  process.env.POSTGRES_URL = TEST_DB_URL;

  const builder = Test.createTestingModule({ imports: [AppModule.forRoot(env)] });
  if (options.sqs) builder.overrideProvider(SQS_CLIENT).useValue(options.sqs);
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication({ rawBody: true });
  configureApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  const privateKey = await importPKCS8(process.env.TEST_JWT_PRIVATE_KEY!, 'RS256');

  const tokenFor = (sub: string, email = `${sub}@test.local`) =>
    new SignJWT({ email })
      .setProtectedHeader({ alg: 'RS256' })
      .setSubject(sub)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime('10m')
      .sign(privateKey);

  const http = () => request(app.getHttpServer());

  const mailer = app.get<LogMailer>(MAILER);

  return {
    app,
    prisma,
    outbox: () => mailer.outbox,
    http,
    tokenFor,
    async signUp(sub, profile = {}) {
      const token = await tokenFor(sub);
      const res = await http()
        .post('/api/v1/auth/sync')
        .set('Authorization', `Bearer ${token}`)
        .send({ firstname: sub, lastname: 'Test', phone: profile.phone ?? '' })
        .expect(201);
      return { token, userId: (res.body as { id: string }).id };
    },
    async reset() {
      mailer.outbox.length = 0;
      // Every application table, so new models never leak state between tests.
      const tables = await prisma.$queryRaw<{ tablename: string }[]>`
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
      if (tables.length > 0) {
        await prisma.$executeRawUnsafe(
          `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} CASCADE`,
        );
      }
    },
    close: () => app.close(),
  };
}
