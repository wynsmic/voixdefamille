import { signFakeWebhook } from '../../src/modules/commerce/adapters/payment/fake-payment.gateway';
import { InProcessJobQueue } from '../../src/shared/messaging/in-process-job-queue';
import { OutboxRelay } from '../../src/shared/messaging/outbox-relay';
import { createHarness, type Harness } from '../support/harness';

describe('Payment webhook (integration)', () => {
  let h: Harness;
  let relay: OutboxRelay;
  let jobs: InProcessJobQueue;

  beforeAll(async () => {
    h = await createHarness();
    relay = h.app.get(OutboxRelay);
    jobs = h.app.get(InProcessJobQueue);
  });

  /** Publish outbox events, then run the e-mail jobs they enqueue. */
  const deliver = async () => {
    await relay.drainOnce();
    await jobs.drain();
  };
  beforeEach(() => h.reset());
  afterAll(() => h.close());

  async function checkout(extra: Record<string, unknown> = {}) {
    const { body } = await h
      .http()
      .post('/api/v1/checkout/gift')
      .send({
        buyerEmail: 'sophie@example.fr',
        buyerName: 'Sophie',
        recipientName: 'Monique <b>',
        senderName: 'Sophie',
        message: 'Bon anniversaire',
        ...extra,
      })
      .expect(201);
    return body.orderId as string;
  }

  function webhook(event: Record<string, unknown>, signature?: string) {
    const body = JSON.stringify(event);
    return h
      .http()
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Fake-Signature', signature ?? signFakeWebhook(body))
      .send(body);
  }

  const completed = (orderId: string, eventId = 'evt_paid', amount = 29000) => ({
    kind: 'CHECKOUT_COMPLETED',
    eventId,
    orderId,
    providerPaymentRef: `pi_${orderId}`,
    amountTotalCents: amount,
  });

  it('marks the order paid once, issues the gift card and emails buyer and recipient', async () => {
    const orderId = await checkout({ sendToEmail: 'paul@example.fr' });
    await webhook(completed(orderId)).expect(200);
    await webhook(completed(orderId)).expect(200); // provider retry

    const order = await h.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { lines: { include: { giftCard: true } } },
    });
    expect(order).toMatchObject({ status: 'PAID', providerPaymentRef: `pi_${orderId}` });
    expect(order.lines.find((l) => l.sku === 'BOOK')!.giftCard!.status).toBe('ISSUED');
    expect(await h.prisma.outboxEvent.count({ where: { type: 'commerce.order.paid' } })).toBe(1);

    await deliver();
    await deliver();
    const mails = h.outbox();
    expect(mails.map((m) => m.to).sort()).toEqual(['paul@example.fr', 'sophie@example.fr']);
    const buyer = mails.find((m) => m.to === 'sophie@example.fr')!;
    expect(buyer.text).toContain(order.lines[0].giftCard?.code ?? '');
    expect(buyer.html).toContain('Monique &lt;b&gt;'); // escaped
    expect(buyer.html).not.toContain('<b>');
  });

  it('does not email the recipient before a scheduled sending date', async () => {
    const orderId = await checkout({
      sendToEmail: 'paul@example.fr',
      sendAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    await webhook(completed(orderId)).expect(200);
    await deliver();
    expect(h.outbox().map((m) => m.to)).toEqual(['sophie@example.fr']);
  });

  it('rejects unsigned or tampered webhooks', async () => {
    const orderId = await checkout();
    await webhook(completed(orderId), 'bad').expect(400);
    expect((await h.prisma.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe(
      'PENDING',
    );
  });

  it('cancels expired checkouts, and still honours a late payment', async () => {
    const orderId = await checkout();
    await webhook({ kind: 'CHECKOUT_EXPIRED', eventId: 'evt_exp', orderId }).expect(200);
    expect((await h.prisma.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe(
      'CANCELLED',
    );
    await webhook(completed(orderId, 'evt_late')).expect(200);
    const order = await h.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { lines: { include: { giftCard: true } } },
    });
    expect(order.status).toBe('PAID');
    expect(order.lines[0].giftCard?.status ?? order.lines[1].giftCard?.status).toBe('ISSUED');
  });

  it('never lowers a refund when events arrive out of order', async () => {
    const orderId = await checkout();
    await webhook(completed(orderId)).expect(200);
    const refund = (eventId: string, amount: number) =>
      webhook({
        kind: 'REFUNDED',
        eventId,
        providerPaymentRef: `pi_${orderId}`,
        amountRefundedCents: amount,
      }).expect(200);
    await refund('evt_full', 29000);
    await refund('evt_partial_late', 10000);
    expect(await h.prisma.order.findUniqueOrThrow({ where: { id: orderId } })).toMatchObject({
      status: 'REFUNDED',
      refundedCents: 29000,
    });
  });

  it('records refunds and cancels the gift card on a full refund', async () => {
    const orderId = await checkout();
    await webhook(completed(orderId)).expect(200);
    await webhook({
      kind: 'REFUNDED',
      eventId: 'evt_ref',
      providerPaymentRef: `pi_${orderId}`,
      amountRefundedCents: 29000,
    }).expect(200);
    const order = await h.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { lines: { include: { giftCard: true } } },
    });
    expect(order).toMatchObject({ status: 'REFUNDED', refundedCents: 29000 });
    expect(order.lines.find((l) => l.sku === 'BOOK')!.giftCard!.status).toBe('CANCELLED');
  });
});
