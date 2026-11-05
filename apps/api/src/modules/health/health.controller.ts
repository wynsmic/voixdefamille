import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * /hb       liveness  — process is up (used by ECS container health check).
 * /hb/ready readiness — dependencies reachable (used by the load balancer and smoke tests).
 */
@Controller('hb')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  live() {
    return { status: 'ok', version: process.env.APP_VERSION ?? 'dev' };
  }

  @Get('ready')
  async ready() {
    if (!(await this.prisma.isHealthy())) {
      throw new ServiceUnavailableException({ status: 'degraded', db: 'down' });
    }
    return {
      status: 'ok',
      db: 'up',
      version: process.env.APP_VERSION ?? 'dev',
    };
  }
}
