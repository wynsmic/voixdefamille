import { Inject, Injectable, Logger } from '@nestjs/common';
import { newId } from '../domain/ids';
import { requestContext } from '../observability/request-context';
import { UnitOfWork } from '../persistence/unit-of-work';
import {
  INBOX,
  type EnqueueOptions,
  type Inbox,
  type JobHandler,
  type JobMap,
  type JobName,
  type JobQueue,
} from './messaging';

const DEFAULT_MAX_ATTEMPTS = 3;
const CONCURRENCY = 4;

/**
 * Stage 1 job queue, in this process. Contract shared with the SQS adapter (P11):
 *  - a job enqueued inside a transaction starts only after it commits (never on rollback);
 *  - handlers run outside any transaction, at most CONCURRENCY at a time;
 *  - at-least-once with dedupe per idempotency key (recorded after success): handlers are idempotent;
 *  - retries with backoff, then an error log (the SQS adapter sends to the dead-letter queue).
 */
@Injectable()
export class InProcessJobQueue implements JobQueue {
  private readonly logger = new Logger(InProcessJobQueue.name);
  private readonly handlers = new Map<string, JobHandler>();
  /** Jobs whose handler has started (delayed jobs waiting for their time are not included). */
  private readonly pending = new Set<Promise<void>>();
  private readonly timers = new Set<NodeJS.Timeout>();
  private active = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(
    private readonly uow: UnitOfWork,
    @Inject(INBOX) private readonly inbox: Inbox,
  ) {}

  register<N extends JobName>(handler: JobHandler<N>): void {
    this.handlers.set(handler.name, handler);
  }

  enqueue<N extends JobName>(name: N, payload: JobMap[N], opts: EnqueueOptions): Promise<void> {
    const handler = this.handlers.get(name);
    if (!handler) throw new Error(`No handler registered for job ${name}`);
    const correlationId = opts.correlationId ?? requestContext.get().correlationId;
    const start = () => {
      const run = this.withSlot(() =>
        this.execute(handler, payload, opts.idempotencyKey, correlationId),
      );
      this.pending.add(run);
      void run.finally(() => this.pending.delete(run));
    };
    this.uow.afterCommit(() => {
      const delayMs = (opts.delaySeconds ?? 0) * 1000;
      if (delayMs <= 0) return start();
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        start();
      }, delayMs);
      this.timers.add(timer);
    });
    return Promise.resolve();
  }

  /** Waits until every started job has finished (tests). */
  async drain(): Promise<void> {
    while (this.pending.size > 0) await Promise.all([...this.pending]);
  }

  /** Graceful shutdown: drops delayed jobs not yet started (in-process only), finishes running ones. */
  async shutdown(): Promise<void> {
    if (this.timers.size > 0)
      this.logger.warn(`Dropping ${this.timers.size} delayed job(s) at shutdown`);
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
    await this.drain();
  }

  private async withSlot<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= CONCURRENCY) {
      // The releasing job hands its slot over directly (active stays unchanged).
      await new Promise<void>((r) => this.waiting.push(r));
    } else {
      this.active++;
    }
    try {
      return await fn();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }

  private async execute(
    handler: JobHandler,
    payload: unknown,
    idempotencyKey: string,
    correlationId?: string,
  ): Promise<void> {
    const entry = { source: 'job', messageId: idempotencyKey, consumer: handler.name };
    const max = handler.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    for (let attempt = 1; attempt <= max; attempt++) {
      try {
        if (await this.inbox.isProcessed(entry)) return;
        await requestContext.run({ correlationId }, () =>
          handler.handle(payload as never, { messageId: newId(), attempt, correlationId }),
        );
        await this.uow.run(() => this.inbox.claim(entry));
        return;
      } catch (err) {
        const msg = `Job ${handler.name} failed (attempt ${attempt}/${max}): ${(err as Error).message}`;
        if (attempt === max) {
          this.logger.error(msg);
          return;
        }
        this.logger.warn(msg);
        await sleep(200 * 2 ** attempt);
      }
    }
  }
}

function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve();
}
