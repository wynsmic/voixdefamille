import { INestApplication, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { ENV } from './config/config.module';
import type { Env } from './config/env';

/** Shared by main.ts and integration tests so both run the exact same pipeline. */
export function configureApp(app: INestApplication): void {
  const env = app.get<Env>(ENV);
  app.useLogger(app.get(Logger));
  app.use(helmet());
  // Deployed: client → CloudFront → ALB → task. Trusting those two hops makes
  // req.ip the real client address (used by sign-in rate limits).
  const deployed = env.NODE_ENV === 'staging' || env.NODE_ENV === 'production';
  (app.getHttpAdapter().getInstance() as { set(k: string, v: unknown): void }).set(
    'trust proxy',
    deployed ? 2 : 'loopback',
  );
  app.enableCors({ origin: env.CORS_ORIGINS, credentials: true });
  // whitelist: unknown fields are stripped (prevents mass assignment) while
  // staying compatible with clients that send whole objects.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
}
