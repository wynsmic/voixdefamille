import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { importPKCS8, SignJWT } from 'jose';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { validateEnv } from '../../src/config/env';
import { PrismaService } from '../../src/prisma/prisma.service';
import { TEST_DB_URL } from './global-setup';

const ISSUER = 'https://memori.test/';
const AUDIENCE = 'SupApi';

export interface Harness {
  app: INestApplication;
  prisma: PrismaService;
  http: () => ReturnType<typeof request>;
  tokenFor: (sub: string, email?: string) => Promise<string>;
  /** Creates (or returns) a synced user and their bearer token. */
  signUp: (sub: string, profile?: { phone?: string }) => Promise<{ token: string; userId: string }>;
  reset: () => Promise<void>;
  close: () => Promise<void>;
}

export async function createHarness(): Promise<Harness> {
  const env = validateEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    POSTGRES_URL: TEST_DB_URL,
    AUTH0_ISSUER: 'https://unused.example.com/',
    AUTH0_AUDIENCE: AUDIENCE,
    AUTH_TEST_PUBLIC_KEY: process.env.TEST_JWT_PUBLIC_KEY,
    AUTH_TEST_ISSUER: ISSUER,
  });
  // Prisma reads the URL from the environment.
  process.env.POSTGRES_URL = TEST_DB_URL;

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.forRoot(env)],
  }).compile();
  const app = moduleRef.createNestApplication();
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

  return {
    app,
    prisma,
    http,
    tokenFor,
    async signUp(sub, profile = {}) {
      const token = await tokenFor(sub);
      const res = await http()
        .post('/auth/sync')
        .set('Authorization', `Bearer ${token}`)
        .send({ firstname: sub, lastname: 'Test', phone: profile.phone ?? '' })
        .expect(201);
      return { token, userId: (res.body as { id: string }).id };
    },
    async reset() {
      await prisma.$executeRawUnsafe(
        'TRUNCATE "Order", "TranscriptSegment", "Transcript", "Recording", "Chapter", "InterviewSession", "GlossaryTerm", "ProjectMember", "Project", "Storyteller", "AuthProvider", "User" CASCADE',
      );
    },
    close: () => app.close(),
  };
}
