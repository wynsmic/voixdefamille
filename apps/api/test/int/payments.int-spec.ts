import { signFakeWebhook } from '../../src/modules/commerce/adapters/payment/fake-payment.gateway';
import { GiftCardScheduler } from '../../src/modules/commerce/application/gift-card-scheduler';
import { ORDER_REPOSITORY } from '../../src/modules/commerce/domain/checkout';
import { MAILER } from '../../src/modules/identity/domain/sign-in';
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

  it('shows the order status to the success page only with the provider session id', async () => {
    const orderId = await checkout();
    const status = (session: string) =>
      h.http().get(`/api/v1/orders/${orderId}/status`).query({ session_id: session });
    await status('fake_other').expect(404);
    expect((await status(`fake_${orderId}`).expect(200)).body).toEqual({
      status: 'PENDING',
      printToken: null,
    });
    await webhook(completed(orderId)).expect(200);
    const paid = (await status(`fake_${orderId}`).expect(200)).body;
    expect(paid.status).toBe('PAID');
    expect(paid.printToken).toMatch(/^[\w-]{43}$/);

    const card = await h.http().get(`/api/v1/gift-cards/${paid.printToken}`).expect(200);
    expect(card.body).toMatchObject({ recipientName: 'Monique <b>', status: 'ISSUED' });
    await h
      .http()
      .get(`/api/v1/gift-cards/${'x'.repeat(43)}`)
      .expect(404);
  });

  it('sends scheduled gift cards once, on their date', async () => {
    const sendAt = new Date(Date.now() + 3_600_000);
    const orderId = await checkout({
      sendToEmail: 'paul@example.fr',
      sendAt: sendAt.toISOString(),
    });
    await webhook(completed(orderId)).expect(200);
    await deliver();
    const scheduler = h.app.get(GiftCardScheduler);
    expect(await scheduler.runOnce(new Date())).toBe(0);
    const later = new Date(sendAt.getTime() + 1000);
    expect(await scheduler.runOnce(later)).toBe(1);
    expect(await scheduler.runOnce(later)).toBe(0);
    const toPaul = h.outbox().filter((m) => m.to === 'paul@example.fr');
    expect(toPaul).toHaveLength(1);
    expect(toPaul[0].text).toContain('/bon-cadeau/');
    expect(toPaul[0].text).not.toMatch(/bon-cadeau\/VDF-/);
  });

  it('retries a failed scheduled sending with backoff, and recovers a crashed sender', async () => {
    const sendAt = new Date(Date.now() + 60_000);
    const orderId = await checkout({
      sendToEmail: 'paul@example.fr',
      sendAt: sendAt.toISOString(),
    });
    await webhook(completed(orderId)).expect(200);
    await deliver();
    const scheduler = h.app.get(GiftCardScheduler);
    const mailer = h.app.get<{ send: () => Promise<void> }>(MAILER);
    const t0 = new Date(sendAt.getTime() + 1000);

    const spy = jest.spyOn(mailer, 'send').mockRejectedValueOnce(new Error('SES down'));
    expect(await scheduler.runOnce(t0)).toBe(0);
    spy.mockRestore();
    const card = await h.prisma.giftCard.findFirstOrThrow({
      where: { sendToEmail: 'paul@example.fr' },
    });
    expect(card.sendAttempts).toBe(1);
    expect(await scheduler.runOnce(t0)).toBe(0); // in backoff (2 min)
    expect(await scheduler.runOnce(new Date(t0.getTime() + 3 * 60_000))).toBe(1);

    // A sender that crashes after claiming: the lease expires and another tick sends.
    const order2 = await checkout({
      buyerEmail: 'other@example.fr',
      sendToEmail: 'lea@example.fr',
      sendAt: sendAt.toISOString(),
    });
    await webhook(completed(order2, 'evt_paid_2')).expect(200);
    await deliver();
    const repo = h.app.get<{ claimDueGiftCards: (now: Date, n: number) => Promise<unknown[]> }>(
      ORDER_REPOSITORY,
    );
    expect(await repo.claimDueGiftCards(t0, 10)).toHaveLength(1); // then "crash"
    expect(await scheduler.runOnce(t0)).toBe(0);
    expect(await scheduler.runOnce(new Date(t0.getTime() + 11 * 60_000))).toBe(1);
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
