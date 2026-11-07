import Stripe from 'stripe';
import {
  CHECKOUT_SESSION_MS,
  InvalidWebhookSignatureError,
  type CreateCheckoutInput,
  type PaymentEvent,
  type PaymentGateway,
} from '../../domain/checkout';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Our order id, only if it is one (a foreign session must not crash the handler and be retried). */
function orderIdOf(session: Stripe.Checkout.Session): string | null {
  const id = session.metadata?.orderId ?? session.client_reference_id;
  return id && UUID.test(id) ? id : null;
}

/** Stripe Checkout (hosted payment page). Amounts are tax inclusive, in euros. */
export class StripePaymentGateway implements PaymentGateway {
  readonly provider = 'stripe';

  constructor(
    private readonly stripe: Stripe,
    private readonly requireTerms: boolean,
    private readonly webhookSecret: string,
  ) {}

  parseWebhook(rawBody: Buffer, signature: string | undefined): PaymentEvent {
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature ?? '', this.webhookSecret);
    } catch (err) {
      throw new InvalidWebhookSignatureError((err as Error).message);
    }
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object;
        const orderId = orderIdOf(session);
        // "completed" with a delayed method (e.g. SEPA) is not paid yet: wait for async success.
        const settled =
          session.payment_status === 'paid' || session.payment_status === 'no_payment_required';
        if (!orderId || !settled) {
          return { kind: 'IGNORED', eventId: event.id, providerType: event.type };
        }
        return {
          kind: 'CHECKOUT_COMPLETED',
          eventId: event.id,
          orderId,
          providerPaymentRef:
            typeof session.payment_intent === 'string'
              ? session.payment_intent
              : (session.payment_intent?.id ?? null),
          amountTotalCents: session.amount_total ?? 0,
        };
      }
      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed': {
        const session = event.data.object;
        const orderId = orderIdOf(session);
        return orderId
          ? { kind: 'CHECKOUT_EXPIRED', eventId: event.id, orderId }
          : { kind: 'IGNORED', eventId: event.id, providerType: event.type };
      }
      case 'charge.refunded': {
        const charge = event.data.object;
        const ref =
          typeof charge.payment_intent === 'string'
            ? charge.payment_intent
            : charge.payment_intent?.id;
        return ref
          ? {
              kind: 'REFUNDED',
              eventId: event.id,
              providerPaymentRef: ref,
              amountRefundedCents: charge.amount_refunded,
            }
          : { kind: 'IGNORED', eventId: event.id, providerType: event.type };
      }
      default:
        return { kind: 'IGNORED', eventId: event.id, providerType: event.type };
    }
  }

  async createCheckout(input: CreateCheckoutInput): Promise<{ sessionId: string; url: string }> {
    const session = await this.stripe.checkout.sessions.create(
      {
        mode: 'payment',
        locale: 'fr',
        customer_email: input.customerEmail,
        client_reference_id: input.orderId,
        metadata: { orderId: input.orderId },
        payment_intent_data: { metadata: { orderId: input.orderId } },
        line_items: input.lines.map((l) => ({
          quantity: l.quantity,
          price_data: {
            currency: 'eur',
            unit_amount: l.unitAmountCents,
            tax_behavior: 'inclusive',
            product_data: { name: l.name },
          },
        })),
        // Stripe fills {CHECKOUT_SESSION_ID}: the success page can check the actual session.
        success_url: `${input.successUrl}&session_id={CHECKOUT_SESSION_ID}`,
        // Computed at call time: Stripe requires at least 30 minutes from creation.
        expires_at: Math.floor((Date.now() + CHECKOUT_SESSION_MS) / 1000),
        cancel_url: input.cancelUrl,
        ...(this.requireTerms
          ? {
              consent_collection: { terms_of_service: 'required' as const },
              custom_text: {
                terms_of_service_acceptance: {
                  message: 'J’accepte les conditions générales de vente de Voix de Famille.',
                },
              },
            }
          : {}),
      },
      { idempotencyKey: input.idempotencyKey },
    );
    if (!session.url) throw new Error('Stripe returned a checkout session without URL');
    return { sessionId: session.id, url: session.url };
  }
}
