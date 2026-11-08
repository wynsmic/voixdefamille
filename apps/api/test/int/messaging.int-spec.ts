import { InProcessEventBus } from '../../src/shared/messaging/in-process-event-bus';
import { InProcessJobQueue } from '../../src/shared/messaging/in-process-job-queue';
import { JobRegistry } from '../../src/shared/messaging/job-registry';
import {
  INBOX,
  OUTBOX,
  type DomainEvent,
  type Inbox,
  type Outbox,
} from '../../src/shared/messaging/messaging';
import { OutboxRelay } from '../../src/shared/messaging/outbox-relay';
import { UnitOfWork } from '../../src/shared/persistence/unit-of-work';
import { newId } from '../../src/shared/domain/ids';
import { createHarness, type Harness } from '../support/harness';

declare module '../../src/shared/messaging/messaging' {
  interface JobMap {
    'test.count': { n: number };
  }
}

describe('Messaging seams (integration)', () => {
  let h: Harness;
  let uow: UnitOfWork;
  let outbox: Outbox;
  let inbox: Inbox;
  let relay: OutboxRelay;
  let bus: InProcessEventBus;
  let jobs: InProcessJobQueue;
  let registry: JobRegistry;
  const seen: DomainEvent[] = [];
  let failNext = 0;

  beforeAll(async () => {
    h = await createHarness();
    uow = h.app.get(UnitOfWork);
    outbox = h.app.get(OUTBOX);
    inbox = h.app.get(INBOX);
    relay = h.app.get(OutboxRelay);
    bus = h.app.get(InProcessEventBus);
    jobs = h.app.get(InProcessJobQueue);
    registry = h.app.get(JobRegistry);
    bus.subscribe({
      consumer: 'test.recorder',
      eventTypes: ['test.happened'],
      handle: async (e) => {
        if (failNext > 0) {
          failNext--;
          throw new Error('boom');
        }
        seen.push(e);
      },
    });
  });
  beforeEach(async () => {
    seen.length = 0;
    failNext = 0;
    await h.reset();
  });
  afterAll(() => h.close());

  const event = (n: number) => ({
    type: 'test.happened',
    aggregateType: 'Test',
    aggregateId: newId(),
    payload: { n },
  });

  it('publishes committed events once, in insertion order', async () => {
    await uow.run(() => outbox.append(event(1), event(2)));
    expect(await relay.drainOnce()).toEqual({ published: 2, failed: 0 });
    expect(seen.map((e) => (e.payload as { n: number }).n)).toEqual([1, 2]);
    expect(await relay.drainOnce()).toEqual({ published: 0, failed: 0 });
  });

  it('drops events of a rolled-back transaction and refuses appends outside one', async () => {
    await expect(
      uow.run(async () => {
        await outbox.append(event(1));
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    expect(await h.prisma.outboxEvent.count()).toBe(0);
    await expect(outbox.append(event(2))).rejects.toThrow(/inside UnitOfWork/);
  });

  it('never publishes an event twice when several relays run concurrently', async () => {
    await uow.run(() => outbox.append(...Array.from({ length: 30 }, (_, i) => event(i))));
    const results = await Promise.all([
      relay.drainOnce(10),
      relay.drainOnce(10),
      relay.drainOnce(10),
    ]);
    const concurrent = results.reduce((sum, r) => sum + r.published, 0);
    const rest = await relay.drainOnce(50);
    expect(concurrent + rest.published).toBe(30);
    expect(seen).toHaveLength(30);
    expect(new Set(seen.map((e) => e.id)).size).toBe(30);
  });

  it('retries a failing handler and records the error', async () => {
    failNext = 1;
    await uow.run(() => outbox.append(event(7)));
    expect(await relay.drainOnce()).toEqual({ published: 0, failed: 1 });
    const row = await h.prisma.outboxEvent.findFirstOrThrow();
    expect(row).toMatchObject({ attempts: 1, publishedAt: null });
    expect(row.lastError).toContain('boom');
    expect(row.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
    // Backoff: not retried before nextAttemptAt.
    expect(await relay.drainOnce()).toEqual({ published: 0, failed: 0 });
    await h.prisma.outboxEvent.updateMany({ data: { nextAttemptAt: new Date() } });
    expect(await relay.drainOnce()).toEqual({ published: 1, failed: 0 });
  });

  it('does not take events leased by another relay until the lease expires', async () => {
    await uow.run(() => outbox.append(event(1)));
    await h.prisma.outboxEvent.updateMany({ data: { lockedUntil: new Date(Date.now() + 60_000) } });
    expect(await relay.drainOnce()).toEqual({ published: 0, failed: 0 });
    await h.prisma.outboxEvent.updateMany({ data: { lockedUntil: new Date(Date.now() - 1) } });
    expect(await relay.drainOnce()).toEqual({ published: 1, failed: 0 });
  });

  it('inbox: a consumer handles a given message only once', async () => {
    const entry = { source: 'stripe', messageId: 'evt_1', consumer: 'commerce.order-paid' };
    expect(await uow.run(() => inbox.claim(entry))).toBe(true);
    expect(await uow.run(() => inbox.claim(entry))).toBe(false);
    expect(await uow.run(() => inbox.claim({ ...entry, consumer: 'audit' }))).toBe(true);
  });

  it('jobs: idempotent per key and retried on failure', async () => {
    const handled: number[] = [];
    let failures = 1;
    registry.register({
      name: 'test.count',
      handle: async ({ n }) => {
        if (failures-- > 0) throw new Error('transient');
        handled.push(n);
      },
    });
    await jobs.enqueue('test.count', { n: 1 }, { idempotencyKey: 'k1' });
    await jobs.drain();
    await jobs.enqueue('test.count', { n: 1 }, { idempotencyKey: 'k1' });
    await jobs.drain();
    expect(handled).toEqual([1]);
  });

  it('jobs enqueued in a transaction start after commit, never after a rollback', async () => {
    const handled: number[] = [];
    registry.register({ name: 'test.count', handle: async ({ n }) => void handled.push(n) });
    await expect(
      uow.run(async () => {
        await jobs.enqueue('test.count', { n: 1 }, { idempotencyKey: 'rolled-back' });
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    await uow.run(async () => {
      await jobs.enqueue('test.count', { n: 2 }, { idempotencyKey: 'committed' });
      expect(handled).toEqual([]); // not before commit
    });
    await jobs.drain();
    expect(handled).toEqual([2]);
  });
});
