import { Inject, Injectable, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { PrismaClient } from '../generated/prisma/client';

/**
 * PrismaClient (Prisma 7, driver adapter `pg`). Migrations are NOT applied here:
 * they run as a dedicated deploy step (`npm run db:migrate`) before new tasks start.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnApplicationShutdown {
  constructor(@Inject(ENV) env: Env) {
    super({
      adapter: new PrismaPg({
        connectionString: env.POSTGRES_URL,
        max: env.DB_POOL_MAX,
        // Fail fast instead of queueing forever when the pool is exhausted (pg default: no timeout).
        connectionTimeoutMillis: env.DB_CONNECTION_TIMEOUT_MS,
        statement_timeout: env.DB_STATEMENT_TIMEOUT_MS,
      }),
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  /** Last shutdown step: background work stops in onModuleDestroy, before the pool closes. */
  async onApplicationShutdown() {
    await this.$disconnect();
  }

  async isHealthy(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
