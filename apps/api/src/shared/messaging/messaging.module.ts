import {
  Global,
  Inject,
  Module,
  OnApplicationBootstrap,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { SQSClient } from '@aws-sdk/client-sqs';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { UnitOfWork } from '../persistence/unit-of-work';
import { InProcessEventBus } from './in-process-event-bus';
import { InProcessJobQueue } from './in-process-job-queue';
import { JobRegistry } from './job-registry';
import { EVENT_PUBLISHER, INBOX, JOB_QUEUE, OUTBOX } from './messaging';
import { OutboxRelay } from './outbox-relay';
import { PrismaInbox } from './prisma-inbox';
import { PrismaOutbox } from './prisma-outbox';
import { SQS_CLIENT, SqsJobConsumer, SqsJobDispatcher, SqsJobQueue } from './sqs-job-queue';

@Global()
@Module({
  providers: [
    UnitOfWork,
    InProcessEventBus,
    JobRegistry,
    InProcessJobQueue,
    SqsJobQueue,
    SqsJobDispatcher,
    SqsJobConsumer,
    OutboxRelay,
    // Region and credentials from AWS_REGION and the ECS task role.
    { provide: SQS_CLIENT, useFactory: () => new SQSClient({}) },
    { provide: OUTBOX, useClass: PrismaOutbox },
    { provide: INBOX, useClass: PrismaInbox },
    { provide: EVENT_PUBLISHER, useExisting: InProcessEventBus },
    {
      provide: JOB_QUEUE,
      inject: [ENV, InProcessJobQueue, SqsJobQueue],
      useFactory: (env: Env, memory: InProcessJobQueue, sqs: SqsJobQueue) =>
        env.JOB_QUEUE_DRIVER === 'sqs' ? sqs : memory,
    },
  ],
  exports: [
    UnitOfWork,
    InProcessEventBus,
    JobRegistry,
    InProcessJobQueue,
    SqsJobConsumer,
    OutboxRelay,
    OUTBOX,
    INBOX,
    EVENT_PUBLISHER,
    JOB_QUEUE,
  ],
})
export class MessagingModule implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly relay: OutboxRelay,
    private readonly jobs: InProcessJobQueue,
    private readonly bus: InProcessEventBus,
    private readonly dispatcher: SqsJobDispatcher,
    private readonly consumer: SqsJobConsumer,
  ) {}

  /**
   * Wherever the relay runs, it hands queued jobs to SQS. Always subscribed: after a switch back to
   * the memory driver, unsent jobs fail (and wait) instead of being marked published and lost.
   */
  onModuleInit() {
    this.bus.subscribe(this.dispatcher);
  }

  /** Background work runs in workers, and in the API when one process does everything (APP_ROLE=all). */
  onApplicationBootstrap() {
    if (this.env.APP_ROLE === 'api') return;
    this.relay.start(this.env.OUTBOX_RELAY_INTERVAL_MS);
    if (this.env.JOB_QUEUE_DRIVER === 'sqs') this.consumer.start();
  }

  /** Runs before the database pool closes (PrismaService disconnects on application shutdown). */
  async onModuleDestroy() {
    await this.consumer.stop();
    await this.relay.stop();
    await this.jobs.shutdown();
  }
}
