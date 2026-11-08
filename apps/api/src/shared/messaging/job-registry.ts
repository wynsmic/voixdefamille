import { Inject, Injectable } from '@nestjs/common';
import { requestContext } from '../observability/request-context';
import { UnitOfWork } from '../persistence/unit-of-work';
import { INBOX, type Inbox, type JobContext, type JobHandler, type JobName } from './messaging';

export const DEFAULT_MAX_ATTEMPTS = 3;
/**
 * Below the SQS redrive limit (maxReceiveCount 10 in infra): the app dead-letters a job itself,
 * with its error, before SQS would move it silently.
 */
export const MAX_JOB_ATTEMPTS = 8;

/**
 * Job handlers of this process, shared by both queue adapters (in-process and SQS).
 * Every process registers every handler: the API only enqueues, workers run them.
 */
@Injectable()
export class JobRegistry {
  private readonly handlers = new Map<string, JobHandler>();

  constructor(
    private readonly uow: UnitOfWork,
    @Inject(INBOX) private readonly inbox: Inbox,
  ) {}

  register<N extends JobName>(handler: JobHandler<N>): void {
    if ((handler.maxAttempts ?? DEFAULT_MAX_ATTEMPTS) > MAX_JOB_ATTEMPTS)
      throw new Error(`Job ${handler.name}: maxAttempts above ${MAX_JOB_ATTEMPTS}`);
    this.handlers.set(handler.name, handler);
  }

  get(name: string): JobHandler | undefined {
    return this.handlers.get(name);
  }

  /**
   * One attempt, outside any transaction. Dedupe per (idempotency key, job name), recorded after
   * success: a crash between the handler and the record re-runs the handler (handlers are idempotent).
   * Throws when the handler fails; the adapter decides on retry or dead-letter.
   */
  async runOnce(
    handler: JobHandler,
    payload: unknown,
    idempotencyKey: string,
    ctx: JobContext,
  ): Promise<'done' | 'duplicate'> {
    const entry = { source: 'job', messageId: idempotencyKey, consumer: handler.name };
    if (await this.inbox.isProcessed(entry)) return 'duplicate';
    await requestContext.run({ correlationId: ctx.correlationId }, () =>
      handler.handle(payload as never, ctx),
    );
    await this.uow.run(() => this.inbox.claim(entry));
    return 'done';
  }
}
