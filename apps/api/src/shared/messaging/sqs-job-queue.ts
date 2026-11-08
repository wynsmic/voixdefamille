import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  ChangeMessageVisibilityCommand,
  DeleteMessageCommand,
  type Message,
  ReceiveMessageCommand,
  SendMessageCommand,
  SQSClient,
} from '@aws-sdk/client-sqs';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { newId } from '../domain/ids';
import { UnitOfWork } from '../persistence/unit-of-work';
import { DEFAULT_MAX_ATTEMPTS, JobRegistry } from './job-registry';
import {
  OUTBOX,
  type DomainEvent,
  type EnqueueOptions,
  type EventHandler,
  type JobMap,
  type JobName,
  type JobQueue,
  type Outbox,
} from './messaging';

export const SQS_CLIENT = Symbol('SqsClient');
/** Outbox event carrying a job until the relay hands it to SQS. */
export const JOB_REQUESTED = 'messaging.job.requested';
/** SQS maximum message delay. */
export const MAX_DELAY_SECONDS = 900;
/** Messages received per poll = jobs run at the same time by one consumer. */
const CONCURRENCY = 4;

interface JobRequest {
  name: string;
  payload: unknown;
  idempotencyKey: string;
  delaySeconds?: number;
  correlationId?: string;
}

/** SQS message body. */
interface JobMessage {
  name: string;
  payload: unknown;
  idempotencyKey: string;
  correlationId?: string;
}

/** 30 s, 60 s, 120 s … capped at 15 min (applied as the message's visibility timeout). */
export function retryDelaySeconds(attempt: number): number {
  return Math.min(30 * 2 ** (attempt - 1), MAX_DELAY_SECONDS);
}

/**
 * Durable job queue (deployed envs). Same contract as the in-process queue, and nothing is lost
 * between a commit and SQS: the job is written to the outbox with the caller's transaction (or its
 * own), and the outbox relay sends it to SQS (SqsJobDispatcher), retrying until SQS accepts it.
 */
@Injectable()
export class SqsJobQueue implements JobQueue {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly registry: JobRegistry,
    @Inject(OUTBOX) private readonly outbox: Outbox,
  ) {}

  async enqueue<N extends JobName>(
    name: N,
    payload: JobMap[N],
    opts: EnqueueOptions,
  ): Promise<void> {
    if (!this.registry.get(name)) throw new Error(`No handler registered for job ${name}`);
    const delaySeconds = opts.delaySeconds ?? 0;
    if (delaySeconds > MAX_DELAY_SECONDS)
      throw new Error(`delaySeconds above ${MAX_DELAY_SECONDS} (SQS limit)`);
    const request: JobRequest = {
      name,
      payload,
      idempotencyKey: opts.idempotencyKey,
      delaySeconds,
      correlationId: opts.correlationId,
    };
    await this.uow.run(() =>
      this.outbox.append({
        type: JOB_REQUESTED,
        aggregateType: 'Job',
        aggregateId: newId(),
        payload: request,
      }),
    );
  }
}

/** Outbox → SQS. A failed send fails the event, which the relay retries (consumers dedupe). */
@Injectable()
export class SqsJobDispatcher implements EventHandler<DomainEvent<string, JobRequest>> {
  readonly consumer = 'messaging.sqs-dispatch';
  readonly eventTypes = [JOB_REQUESTED];

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(SQS_CLIENT) private readonly sqs: SQSClient,
  ) {}

  async handle(event: DomainEvent<string, JobRequest>): Promise<void> {
    if (!this.env.JOBS_QUEUE_URL) throw new Error('Queued job but no JOBS_QUEUE_URL configured');
    const { name, payload, idempotencyKey, delaySeconds = 0, correlationId } = event.payload;
    // The delay counts from the enqueue, not from the relay's pickup.
    const elapsed = Math.floor((Date.now() - event.occurredAt.getTime()) / 1000);
    const message: JobMessage = {
      name,
      payload,
      idempotencyKey,
      correlationId: correlationId ?? event.correlationId,
    };
    await this.sqs.send(
      new SendMessageCommand({
        QueueUrl: this.env.JOBS_QUEUE_URL,
        MessageBody: JSON.stringify(message),
        DelaySeconds: Math.max(0, Math.min(MAX_DELAY_SECONDS, delaySeconds - elapsed)),
      }),
    );
  }
}

/**
 * Long-polls the jobs queue (workers, or the single MVP process). A failed job becomes visible
 * again after a backoff; after the handler's last attempt it is copied to the dead-letter queue
 * (alarm) and deleted. The queue's redrive policy is the safety net for crash loops.
 * Jobs must finish within the queue's visibility timeout (5 minutes).
 */
@Injectable()
export class SqsJobConsumer {
  private readonly logger = new Logger(SqsJobConsumer.name);
  private loop?: Promise<void>;
  private abort?: AbortController;
  private stopped = true;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(SQS_CLIENT) private readonly sqs: SQSClient,
    private readonly registry: JobRegistry,
  ) {}

  start(): void {
    if (this.loop) return;
    this.stopped = false;
    this.abort = new AbortController();
    this.loop = this.run();
  }

  /** Stops polling, then waits for the jobs in progress. */
  async stop(): Promise<void> {
    this.stopped = true;
    this.abort?.abort();
    await this.loop;
    this.loop = undefined;
  }

  /** One receive (long poll of `waitSeconds`) and its jobs; returns how many messages came in. */
  async pollOnce(waitSeconds = 0): Promise<number> {
    const res = await this.sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: this.env.JOBS_QUEUE_URL,
        MaxNumberOfMessages: CONCURRENCY,
        WaitTimeSeconds: waitSeconds,
        MessageSystemAttributeNames: ['ApproximateReceiveCount'],
      }),
      { abortSignal: this.abort?.signal },
    );
    const messages = res.Messages ?? [];
    await Promise.all(messages.map((m) => this.process(m)));
    return messages.length;
  }

  private async run(): Promise<void> {
    while (!this.stopped) {
      try {
        await this.pollOnce(20);
      } catch (err) {
        if (this.stopped) break;
        this.logger.error(`Job queue poll failed: ${(err as Error).message}`);
        await sleep(5_000, this.abort?.signal);
      }
    }
  }

  private async process(message: Message): Promise<void> {
    const attempt = Number(message.Attributes?.ApproximateReceiveCount ?? '1');
    const job = parseMessage(message.Body);
    if (!job) return this.deadLetter(message, 'Malformed job message');
    const handler = this.registry.get(job.name);
    if (!handler) return this.deadLetter(message, `No handler registered for job ${job.name}`);
    const max = handler.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    try {
      await this.registry.runOnce(handler, job.payload, job.idempotencyKey, {
        messageId: message.MessageId ?? newId(),
        attempt,
        correlationId: job.correlationId,
      });
      await this.settle(message, () => this.delete(message));
    } catch (err) {
      const reason = (err as Error).message;
      const msg = `Job ${job.name} failed (attempt ${attempt}/${max}): ${reason}`;
      if (attempt >= max) {
        this.logger.error(msg);
        return this.deadLetter(message, reason);
      }
      this.logger.warn(msg);
      await this.settle(message, () =>
        this.sqs.send(
          new ChangeMessageVisibilityCommand({
            QueueUrl: this.env.JOBS_QUEUE_URL,
            ReceiptHandle: message.ReceiptHandle,
            VisibilityTimeout: retryDelaySeconds(attempt),
          }),
        ),
      );
    }
  }

  private async deadLetter(message: Message, reason: string): Promise<void> {
    await this.settle(message, async () => {
      await this.sqs.send(
        new SendMessageCommand({
          QueueUrl: this.env.JOBS_DLQ_URL,
          MessageBody: message.Body ?? '',
          MessageAttributes: {
            error: { DataType: 'String', StringValue: reason.slice(0, 1000) || 'unknown' },
          },
        }),
      );
      await this.delete(message);
    });
  }

  private delete(message: Message) {
    return this.sqs.send(
      new DeleteMessageCommand({
        QueueUrl: this.env.JOBS_QUEUE_URL,
        ReceiptHandle: message.ReceiptHandle,
      }),
    );
  }

  /** A failed acknowledgement only means the message comes back (the inbox dedupes it). */
  private async settle(message: Message, fn: () => Promise<unknown>): Promise<void> {
    try {
      await fn();
    } catch (err) {
      this.logger.warn(
        `SQS call failed for message ${message.MessageId}: ${(err as Error).message}`,
      );
    }
  }
}

function parseMessage(body: string | undefined): JobMessage | undefined {
  try {
    const job = JSON.parse(body ?? '') as Partial<JobMessage>;
    if (typeof job.name !== 'string' || typeof job.idempotencyKey !== 'string') return undefined;
    return job as JobMessage;
  } catch {
    return undefined;
  }
}

/** Resolves early when the consumer stops. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    }
  });
}
