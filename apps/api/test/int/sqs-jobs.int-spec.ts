import { SendMessageCommand } from '@aws-sdk/client-sqs';
import { JobRegistry } from '../../src/shared/messaging/job-registry';
import { JOB_QUEUE, type JobQueue } from '../../src/shared/messaging/messaging';
import { OutboxRelay } from '../../src/shared/messaging/outbox-relay';
import { SqsJobConsumer } from '../../src/shared/messaging/sqs-job-queue';
import { UnitOfWork } from '../../src/shared/persistence/unit-of-work';
import { FakeSqs } from '../support/fake-sqs';
import { createHarness, type Harness } from '../support/harness';

declare module '../../src/shared/messaging/messaging' {
  interface JobMap {
    'test.sqs': { n: number };
  }
}

const QUEUE = 'https://sqs.test/1/jobs';
const DLQ = 'https://sqs.test/1/jobs-dlq';

describe('SQS job queue (integration, fake SQS)', () => {
  let h: Harness;
  let sqs: FakeSqs;
  let jobs: JobQueue;
  let relay: OutboxRelay;
  let consumer: SqsJobConsumer;
  let uow: UnitOfWork;
  const handled: number[] = [];
  let failures = 0;

  beforeAll(async () => {
    sqs = new FakeSqs();
    h = await createHarness({
      env: { JOB_QUEUE_DRIVER: 'sqs', JOBS_QUEUE_URL: QUEUE, JOBS_DLQ_URL: DLQ },
      sqs,
    });
    jobs = h.app.get(JOB_QUEUE);
    relay = h.app.get(OutboxRelay);
    consumer = h.app.get(SqsJobConsumer);
    uow = h.app.get(UnitOfWork);
    h.app.get(JobRegistry).register({
      name: 'test.sqs',
      maxAttempts: 2,
      handle: async ({ n }) => {
        if (failures > 0) {
          failures--;
          throw new Error('transient');
        }
        handled.push(n);
      },
    });
  });
  beforeEach(async () => {
    handled.length = 0;
    failures = 0;
    sqs.queues.clear();
    sqs.failSends = 0;
    await h.reset();
  });
  afterAll(() => h.close());

  it('goes through the outbox: nothing on rollback, sent by the relay, run once by the consumer', async () => {
    await expect(
      uow.run(async () => {
        await jobs.enqueue('test.sqs', { n: 1 }, { idempotencyKey: 'rolled-back' });
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    await uow.run(() => jobs.enqueue('test.sqs', { n: 2 }, { idempotencyKey: 'k2' }));
    expect(sqs.messages(QUEUE)).toHaveLength(0); // not before the relay

    expect(await relay.drainOnce()).toEqual({ published: 1, failed: 0 });
    expect(sqs.messages(QUEUE)).toHaveLength(1);
    expect(await consumer.pollOnce()).toBe(1);
    expect(handled).toEqual([2]);
    expect(sqs.messages(QUEUE)).toHaveLength(0);
  });

  it('retries the send while SQS refuses it', async () => {
    sqs.failSends = 1;
    await jobs.enqueue('test.sqs', { n: 3 }, { idempotencyKey: 'k3' });
    expect(await relay.drainOnce()).toEqual({ published: 0, failed: 1 });
    await h.prisma.outboxEvent.updateMany({ data: { nextAttemptAt: new Date() } });
    expect(await relay.drainOnce()).toEqual({ published: 1, failed: 0 });
    expect(sqs.messages(QUEUE)).toHaveLength(1);
  });

  it('runs a job delivered twice only once (same idempotency key)', async () => {
    for (let i = 0; i < 2; i++) {
      await jobs.enqueue('test.sqs', { n: 4 }, { idempotencyKey: 'k4' });
      await relay.drainOnce();
      expect(await consumer.pollOnce()).toBe(1);
    }
    expect(handled).toEqual([4]);
    expect(sqs.messages(QUEUE)).toHaveLength(0);
  });

  it('backs off a failing job, then moves it to the dead-letter queue after the last attempt', async () => {
    failures = 5;
    await jobs.enqueue('test.sqs', { n: 5 }, { idempotencyKey: 'k5' });
    await relay.drainOnce();
    await consumer.pollOnce();
    const [msg] = sqs.messages(QUEUE);
    expect(msg.receiveCount).toBe(1);
    expect(msg.visibleAt).toBeGreaterThan(Date.now() + 20_000); // 30 s backoff

    sqs.makeVisible(QUEUE);
    await consumer.pollOnce();
    expect(sqs.messages(QUEUE)).toHaveLength(0);
    const [dead] = sqs.messages(DLQ);
    expect(dead.attributes?.error?.StringValue).toBe('transient');
    expect(JSON.parse(dead.body)).toMatchObject({ name: 'test.sqs', idempotencyKey: 'k5' });
    expect(handled).toEqual([]);
  });

  it('dead-letters malformed messages and unknown jobs', async () => {
    await sqs.send(
      new SendMessageCommand({
        QueueUrl: QUEUE,
        MessageBody: 'not json',
      }),
    );
    await sqs.send(
      new SendMessageCommand({
        QueueUrl: QUEUE,
        MessageBody: JSON.stringify({ name: 'nope', payload: {}, idempotencyKey: 'x' }),
      }),
    );
    await consumer.pollOnce();
    expect(sqs.messages(QUEUE)).toHaveLength(0);
    expect(sqs.messages(DLQ).map((m) => m.attributes?.error?.StringValue)).toEqual([
      'Malformed job message',
      'No handler registered for job nope',
    ]);
  });

  it('counts the delay from the enqueue and refuses delays above the SQS limit', async () => {
    await jobs.enqueue('test.sqs', { n: 6 }, { idempotencyKey: 'k6', delaySeconds: 120 });
    await h.prisma.outboxEvent.updateMany({
      data: { occurredAt: new Date(Date.now() - 50_000) },
    });
    await relay.drainOnce();
    const [msg] = sqs.messages(QUEUE);
    expect(msg.delaySeconds).toBeGreaterThanOrEqual(69);
    expect(msg.delaySeconds).toBeLessThanOrEqual(70);
    await expect(
      jobs.enqueue('test.sqs', { n: 7 }, { idempotencyKey: 'k7', delaySeconds: 901 }),
    ).rejects.toThrow(/SQS limit/);
  });
});
