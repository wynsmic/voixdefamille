import { randomUUID } from 'node:crypto';
import { DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { AppConfigModule, loadEnv } from './config/config.module';
import type { Env } from './config/env';
import { SessionsModule } from './modules/sessions/sessions.module';
import { CommerceModule } from './modules/commerce/commerce.module';
import { HealthModule } from './modules/health/health.module';
import { IdentityModule } from './modules/identity/identity.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { PrismaModule } from './prisma/prisma.module';
import { MessagingModule } from './shared/messaging/messaging.module';
import { DomainErrorFilter } from './shared/http/domain-error.filter';

const REQUEST_ID = /^[\w-]{8,64}$/;

@Module({})
export class AppModule {
  static forRoot(env: Env = loadEnv()): DynamicModule {
    return {
      module: AppModule,
      imports: [
        AppConfigModule.forRoot(env),
        LoggerModule.forRoot({
          pinoHttp: {
            level: env.LOG_LEVEL,
            // JSON logs in deployed envs (CloudWatch Logs Insights), pretty locally.
            transport:
              env.NODE_ENV === 'development'
                ? { target: 'pino-pretty', options: { singleLine: true } }
                : undefined,
            // Never log credentials or request/response bodies (personal data).
            redact: [
              'req.headers.authorization',
              'req.headers.cookie',
              'res.headers["set-cookie"]',
            ],
            // Correlation id: reuse a sane incoming X-Request-Id (CloudFront, client, job) or mint one;
            // echoed back so a user report can be matched to the logs.
            genReqId: (req, res) => {
              const incoming = req.headers['x-request-id'];
              const id =
                typeof incoming === 'string' && REQUEST_ID.test(incoming) ? incoming : randomUUID();
              res.setHeader('X-Request-Id', id);
              return id;
            },
            autoLogging: {
              ignore: (req) => req.url?.startsWith('/hb') ?? false,
            },
            customProps: () => ({
              env: env.NODE_ENV,
              version: process.env.APP_VERSION ?? 'dev',
            }),
          },
        }),
        PrismaModule,
        MessagingModule,
        HealthModule,
        IdentityModule,
        ProjectsModule,
        SessionsModule,
        CommerceModule,
      ],
      providers: [{ provide: APP_FILTER, useClass: DomainErrorFilter }],
    };
  }
}
