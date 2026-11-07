import { INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { ENV } from './config/config.module';
import type { Env } from './config/env';

export const API_PREFIX = 'api/v1';

/** Shared by main.ts and integration tests so both run the exact same pipeline. */
export function configureApp(app: INestApplication): void {
  const env = app.get<Env>(ENV);
  app.useLogger(app.get(Logger));
  // Versioned API; health checks stay at the root for the load balancer and deploy scripts.
  app.setGlobalPrefix(API_PREFIX, {
    exclude: [
      { path: 'hb', method: RequestMethod.GET },
      { path: 'hb/ready', method: RequestMethod.GET },
    ],
  });
  app.use(helmet());
  // Deployed: client → CloudFront → ALB → task. Trusting those two hops makes
  // req.ip the real client address (used by sign-in rate limits).
  const deployed = env.NODE_ENV === 'staging' || env.NODE_ENV === 'production';
  (app.getHttpAdapter().getInstance() as { set(k: string, v: unknown): void }).set(
    'trust proxy',
    deployed ? 2 : 'loopback',
  );
  app.enableCors({ origin: env.CORS_ORIGINS, credentials: true, exposedHeaders: ['X-Request-Id'] });
  // whitelist: unknown fields are stripped (prevents mass assignment) while
  // staying compatible with clients that send whole objects.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
}
