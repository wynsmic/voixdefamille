import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  InvalidWebhookSignatureError,
  type CreateCheckoutInput,
  type PaymentEvent,
  type PaymentGateway,
} from '../../domain/checkout';

/** Signs fake webhooks in tests and local dev (never accepted with PAYMENT_PROVIDER=stripe). */
export const FAKE_WEBHOOK_SECRET = 'fake-webhook-secret';

export function signFakeWebhook(body: string): string {
  return createHmac('sha256', FAKE_WEBHOOK_SECRET).update(body).digest('hex');
}

/** Local dev and tests: no money moves; "checkout" lands straight on the success page. */
export class FakePaymentGateway implements PaymentGateway {
  readonly provider = 'fake';
  readonly sessions: CreateCheckoutInput[] = [];

  /** Deployed environments never accept fake webhooks (their secret is public). */
  constructor(private readonly acceptWebhooks = true) {}

  createCheckout(input: CreateCheckoutInput) {
    this.sessions.push(input);
    const url = new URL(input.successUrl);
    const sessionId = `fake_${input.orderId}`;
    url.searchParams.set('session_id', sessionId);
    url.searchParams.set('paiement', 'simule');
    return Promise.resolve({ sessionId, url: url.toString() });
  }

  /** Body: a PaymentEvent as JSON; signature: HMAC-SHA256 hex of the body. */
  parseWebhook(rawBody: Buffer, signature: string | undefined): PaymentEvent {
    if (!this.acceptWebhooks) {
      throw new InvalidWebhookSignatureError('Fake webhooks are disabled in this environment');
    }
    const expected = Buffer.from(signFakeWebhook(rawBody.toString('utf8')));
    const given = Buffer.from(signature ?? '');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new InvalidWebhookSignatureError('Invalid fake webhook signature');
    }
    return JSON.parse(rawBody.toString('utf8')) as PaymentEvent;
  }
}
