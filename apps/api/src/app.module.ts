import { DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { AppConfigModule, loadEnv } from './config/config.module';
import type { Env } from './config/env';
import { CallsModule } from './modules/calls/calls.module';
import { HealthModule } from './modules/health/health.module';
import { IdentityModule } from './modules/identity/identity.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { SignalingModule } from './modules/signaling/signaling.module';
import { PrismaModule } from './prisma/prisma.module';
import { DomainErrorFilter } from './shared/http/domain-error.filter';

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
        HealthModule,
        IdentityModule,
        ProjectsModule,
        CallsModule,
        SignalingModule,
      ],
      providers: [{ provide: APP_FILTER, useClass: DomainErrorFilter }],
    };
  }
}
