import { INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { ENV } from './config/config.module';
import type { Env } from './config/env';
import { requestContext } from './shared/observability/request-context';

export const API_PREFIX = 'api/v1';
const REQUEST_ID = /^[\w-]{8,64}$/;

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
  app.use(cookieParser());
  // Correlation id for the whole request (logs via pino's genReqId, outbox events, jobs).
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    req.headers['x-request-id'] = id;
    requestContext.run({ correlationId: id }, next);
  });
  // Deployed: client → CloudFront → ALB → task. Trusting those two hops makes
  // req.ip the real client address (used by sign-in rate limits).
  const deployed = env.NODE_ENV === 'staging' || env.NODE_ENV === 'production';
  (app.getHttpAdapter().getInstance() as { set(k: string, v: unknown): void }).set(
    'trust proxy',
    deployed ? 2 : 'loopback',
  );
  app.enableCors({
    origin: env.CORS_ORIGINS,
    credentials: true,
    exposedHeaders: ['X-Request-Id'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Request-Id',
      'X-Vdf-Csrf',
      'Idempotency-Key',
    ],
  });
  // whitelist: unknown fields are stripped (prevents mass assignment) while
  // staying compatible with clients that send whole objects.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
}
