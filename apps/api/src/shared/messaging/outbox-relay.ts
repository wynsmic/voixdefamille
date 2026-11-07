import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { requestContext } from '../observability/request-context';
import { EVENT_PUBLISHER, type DomainEvent, type EventPublisher } from './messaging';

/** Events failing this many times stop being retried and need a human (alarm on error logs). */
export const MAX_PUBLISH_ATTEMPTS = 10;
/** How long a relay owns claimed rows; a crashed relay's rows are retried after this. */
const LEASE_SECONDS = 120;

interface OutboxRow {
  id: string;
  type: string;
  version: number;
  aggregateType: string;
  aggregateId: string;
  payload: unknown;
  correlationId: string | null;
  occurredAt: Date;
  attempts: number;
  seq: bigint;
  lockedUntil: Date;
}

/** 2 s, 4 s, 8 s … capped at 15 min. */
export function backoffSeconds(attempts: number): number {
  return Math.min(2 ** attempts, 900);
}

/**
 * Publishes committed outbox events at least once:
 *  1. claim a batch with a lease (one short statement, FOR UPDATE SKIP LOCKED);
 *  2. publish each event outside any transaction (handlers open their own);
 *  3. mark it published, or schedule a retry with backoff.
 * Several relays (API, workers) never hold the same event at the same time.
 */
@Injectable()
export class OutboxRelay {
  private readonly logger = new Logger(OutboxRelay.name);
  private timer?: NodeJS.Timeout;
  private running?: Promise<unknown>;
  private stopped = false;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(EVENT_PUBLISHER) private readonly publisher: EventPublisher,
  ) {}

  /** Small batches: the whole batch must be published within one lease. */
  async drainOnce(batchSize = 10): Promise<{ published: number; failed: number }> {
    const rows = await this.prisma.$queryRaw<OutboxRow[]>`
      UPDATE "OutboxEvent" SET "lockedUntil" = now() + make_interval(secs => ${LEASE_SECONDS})
      WHERE "id" IN (
        SELECT "id" FROM "OutboxEvent"
        WHERE "publishedAt" IS NULL
          AND "attempts" < ${MAX_PUBLISH_ATTEMPTS}
          AND "nextAttemptAt" <= now()
          AND ("lockedUntil" IS NULL OR "lockedUntil" < now())
        ORDER BY "seq"
        LIMIT ${batchSize}
        FOR UPDATE SKIP LOCKED)
      RETURNING "id", "type", "version", "aggregateType", "aggregateId", "payload",
                "correlationId", "occurredAt", "attempts", "seq", "lockedUntil"`;
    // UPDATE … RETURNING does not keep the subquery order.
    rows.sort((a, b) => (a.seq < b.seq ? -1 : a.seq > b.seq ? 1 : 0));

    let published = 0;
    let failed = 0;
    for (const row of rows) {
      const event: DomainEvent = {
        id: row.id,
        type: row.type,
        version: row.version,
        aggregateType: row.aggregateType,
        aggregateId: row.aggregateId,
        payload: row.payload,
        occurredAt: row.occurredAt,
        correlationId: row.correlationId ?? undefined,
      };
      try {
        await requestContext.run({ correlationId: event.correlationId }, () =>
          this.publisher.publish(event),
        );
        // Only while this relay still owns the lease (another relay may have taken over).
        await this.prisma.outboxEvent.updateMany({
          where: { id: row.id, lockedUntil: row.lockedUntil },
          data: { publishedAt: new Date(), lockedUntil: null },
        });
        published++;
      } catch (err) {
        failed++;
        const attempts = row.attempts + 1;
        await this.prisma.outboxEvent.updateMany({
          where: { id: row.id, lockedUntil: row.lockedUntil },
          data: {
            attempts,
            lastError: (err as Error).message.slice(0, 2000),
            lockedUntil: null,
            nextAttemptAt: new Date(Date.now() + backoffSeconds(attempts) * 1000),
          },
        });
        const msg = `Outbox event ${row.type} ${row.id} failed (attempt ${attempts})`;
        if (attempts >= MAX_PUBLISH_ATTEMPTS) this.logger.error(`${msg}: giving up`);
        else this.logger.warn(msg);
      }
    }
    return { published, failed };
  }

  start(intervalMs: number): void {
    if (this.timer) return;
    this.stopped = false;
    this.timer = setInterval(() => {
      if (this.running || this.stopped) return; // never overlap
      this.running = this.drainOnce()
        .catch((err: Error) => this.logger.error(`Outbox relay error: ${err.message}`))
        .finally(() => (this.running = undefined));
    }, intervalMs);
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    await this.running;
  }
}
