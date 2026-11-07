import { Global, Inject, Module, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { UnitOfWork } from '../persistence/unit-of-work';
import { InProcessEventBus } from './in-process-event-bus';
import { InProcessJobQueue } from './in-process-job-queue';
import { EVENT_PUBLISHER, INBOX, JOB_QUEUE, OUTBOX } from './messaging';
import { OutboxRelay } from './outbox-relay';
import { PrismaInbox } from './prisma-inbox';
import { PrismaOutbox } from './prisma-outbox';

@Global()
@Module({
  providers: [
    UnitOfWork,
    InProcessEventBus,
    InProcessJobQueue,
    OutboxRelay,
    { provide: OUTBOX, useClass: PrismaOutbox },
    { provide: INBOX, useClass: PrismaInbox },
    { provide: EVENT_PUBLISHER, useExisting: InProcessEventBus },
    { provide: JOB_QUEUE, useExisting: InProcessJobQueue },
  ],
  exports: [
    UnitOfWork,
    InProcessEventBus,
    InProcessJobQueue,
    OutboxRelay,
    OUTBOX,
    INBOX,
    EVENT_PUBLISHER,
    JOB_QUEUE,
  ],
})
export class MessagingModule implements OnApplicationBootstrap, OnModuleDestroy {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly relay: OutboxRelay,
    private readonly jobs: InProcessJobQueue,
  ) {}

  /** The relay runs in workers, and in the API when one process does everything (APP_ROLE=all). */
  onApplicationBootstrap() {
    if (this.env.APP_ROLE !== 'api') this.relay.start(this.env.OUTBOX_RELAY_INTERVAL_MS);
  }

  /** Runs before the database pool closes (PrismaService disconnects on application shutdown). */
  async onModuleDestroy() {
    await this.relay.stop();
    await this.jobs.shutdown();
  }
}
