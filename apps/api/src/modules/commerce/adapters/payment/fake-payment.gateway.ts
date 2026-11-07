import type { CreateCheckoutInput, PaymentGateway } from '../../domain/checkout';

/** Local dev and tests: no money moves; "checkout" lands straight on the success page. */
export class FakePaymentGateway implements PaymentGateway {
  readonly provider = 'fake';
  readonly sessions: CreateCheckoutInput[] = [];

  createCheckout(input: CreateCheckoutInput) {
    this.sessions.push(input);
    const url = new URL(input.successUrl);
    url.searchParams.set('paiement', 'simule');
    return Promise.resolve({ sessionId: `fake_${input.orderId}`, url: url.toString() });
  }
}
