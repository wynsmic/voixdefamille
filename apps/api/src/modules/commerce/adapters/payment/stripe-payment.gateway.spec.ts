import Stripe from 'stripe';
import { InvalidWebhookSignatureError } from '../../domain/checkout';
import { StripePaymentGateway } from './stripe-payment.gateway';

describe('StripePaymentGateway', () => {
  it('creates a French tax-inclusive checkout session tied to the order, idempotently', async () => {
    const create = jest
      .fn()
      .mockResolvedValue({ id: 'cs_1', url: 'https://checkout.stripe.com/c/cs_1' });
    const stripe = { checkout: { sessions: { create } } } as unknown as Stripe;
    const gateway = new StripePaymentGateway(stripe, true, 'whsec_test');

    const res = await gateway.createCheckout({
      orderId: 'o1',
      lines: [{ name: 'Le livre de sa vie', quantity: 1, unitAmountCents: 29000 }],
      customerEmail: 'a@b.test',
      successUrl: 'https://app.test/offrir/merci?commande=o1',
      cancelUrl: 'https://app.test/offrir',
      idempotencyKey: 'checkout-o1',
    });

    expect(res).toEqual({ sessionId: 'cs_1', url: 'https://checkout.stripe.com/c/cs_1' });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'payment',
        locale: 'fr',
        client_reference_id: 'o1',
        metadata: { orderId: 'o1' },
        consent_collection: { terms_of_service: 'required' },
        success_url: 'https://app.test/offrir/merci?commande=o1&session_id={CHECKOUT_SESSION_ID}',
        expires_at: expect.any(Number),
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'eur',
              unit_amount: 29000,
              tax_behavior: 'inclusive',
              product_data: { name: 'Le livre de sa vie' },
            },
          },
        ],
      }),
      { idempotencyKey: 'checkout-o1' },
    );
    const { expires_at } = create.mock.calls[0][0] as { expires_at: number };
    expect(expires_at * 1000 - Date.now()).toBeGreaterThan(34 * 60 * 1000);
  });
});

describe('StripePaymentGateway webhooks', () => {
  const ORDER = '01933b5e-8c1a-7e2f-9b4d-2a1c3e4f5a6b';
  // Real signature verification with the SDK's test helper.
  const stripe = new Stripe('sk_test_dummy');
  const gateway = new StripePaymentGateway(stripe, false, 'whsec_test');
  const sign = (payload: string) =>
    stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_test' });

  const sessionEvent = (type: string, paymentStatus: string) =>
    JSON.stringify({
      id: 'evt_1',
      type,
      data: {
        object: {
          id: 'cs_1',
          metadata: { orderId: ORDER },
          payment_status: paymentStatus,
          payment_intent: 'pi_1',
          amount_total: 29000,
        },
      },
    });

  it('maps a paid checkout to CHECKOUT_COMPLETED', () => {
    const payload = sessionEvent('checkout.session.completed', 'paid');
    expect(gateway.parseWebhook(Buffer.from(payload), sign(payload))).toEqual({
      kind: 'CHECKOUT_COMPLETED',
      eventId: 'evt_1',
      orderId: ORDER,
      providerPaymentRef: 'pi_1',
      amountTotalCents: 29000,
    });
  });

  it('waits for asynchronous payment methods', () => {
    const payload = sessionEvent('checkout.session.completed', 'unpaid');
    expect(gateway.parseWebhook(Buffer.from(payload), sign(payload)).kind).toBe('IGNORED');
  });

  it('ignores sessions that are not ours (no order uuid) instead of failing forever', () => {
    const payload = sessionEvent('checkout.session.completed', 'paid').replace(ORDER, 'not-a-uuid');
    expect(gateway.parseWebhook(Buffer.from(payload), sign(payload)).kind).toBe('IGNORED');
  });

  it('cancels on a failed asynchronous payment', () => {
    const payload = sessionEvent('checkout.session.async_payment_failed', 'unpaid');
    expect(gateway.parseWebhook(Buffer.from(payload), sign(payload))).toEqual({
      kind: 'CHECKOUT_EXPIRED',
      eventId: 'evt_1',
      orderId: ORDER,
    });
  });

  it('rejects a bad signature', () => {
    const payload = sessionEvent('checkout.session.completed', 'paid');
    expect(() => gateway.parseWebhook(Buffer.from(payload), 't=1,v1=bad')).toThrow(
      InvalidWebhookSignatureError,
    );
  });
});
