/** Messaging seams (docs/adr/0006): domain events via a transactional outbox, idempotent inbox, jobs. */

export interface DomainEvent<TType extends string = string, TPayload = unknown> {
  id: string;
  type: TType;
  version: number;
  aggregateType: string;
  aggregateId: string;
  payload: TPayload;
  occurredAt: Date;
  correlationId?: string;
}

export type NewDomainEvent<T extends string = string, P = unknown> = Omit<
  DomainEvent<T, P>,
  'id' | 'occurredAt' | 'correlationId' | 'version'
> & { version?: number };

export interface Outbox {
  /** Must run inside UnitOfWork.run: the event commits (or rolls back) with the state change. */
  append(...events: NewDomainEvent[]): Promise<void>;
}

export interface EventPublisher {
  publish(event: DomainEvent): Promise<void>;
}

/** At-least-once delivery: handlers dedupe with the inbox (consumer name). */
export interface EventHandler<E extends DomainEvent = DomainEvent> {
  readonly consumer: string;
  readonly eventTypes: readonly string[];
  handle(event: E): Promise<void>;
}

export interface InboxEntry {
  source: string;
  messageId: string;
  consumer: string;
  payload?: unknown;
}

export interface Inbox {
  /** Inside UnitOfWork.run: records the message; false when this consumer already handled it. */
  claim(entry: InboxEntry): Promise<boolean>;
  isProcessed(entry: Omit<InboxEntry, 'payload'>): Promise<boolean>;
}

/** Declaration-merged by modules that define jobs. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface JobMap {}
export type JobName = Extract<keyof JobMap, string>;

export interface EnqueueOptions {
  idempotencyKey: string;
  /** Up to 15 minutes (SQS limit); longer delays use a stored date + the minute scheduler. */
  delaySeconds?: number;
  correlationId?: string;
}

export interface JobQueue {
  enqueue<N extends JobName>(name: N, payload: JobMap[N], opts: EnqueueOptions): Promise<void>;
}

export interface JobContext {
  messageId: string;
  attempt: number;
  correlationId?: string;
}

export interface JobHandler<N extends JobName = JobName> {
  readonly name: N;
  readonly maxAttempts?: number;
  /** Throwing retries the job, then sends it to the dead-letter queue. */
  handle(payload: JobMap[N], ctx: JobContext): Promise<void>;
}

export const OUTBOX = Symbol('Outbox');
export const EVENT_PUBLISHER = Symbol('EventPublisher');
export const INBOX = Symbol('Inbox');
export const JOB_QUEUE = Symbol('JobQueue');
export const EVENT_HANDLERS = Symbol('EventHandlers');
export const JOB_HANDLERS = Symbol('JobHandlers');
