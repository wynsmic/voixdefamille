import type Stripe from 'stripe';
import { StripePaymentGateway } from './stripe-payment.gateway';

describe('StripePaymentGateway', () => {
  it('creates a French tax-inclusive checkout session tied to the order, idempotently', async () => {
    const create = jest
      .fn()
      .mockResolvedValue({ id: 'cs_1', url: 'https://checkout.stripe.com/c/cs_1' });
    const stripe = { checkout: { sessions: { create } } } as unknown as Stripe;
    const gateway = new StripePaymentGateway(stripe, true);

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
