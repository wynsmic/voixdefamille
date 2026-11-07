import Stripe from 'stripe';
import {
  CHECKOUT_SESSION_MS,
  type CreateCheckoutInput,
  type PaymentGateway,
} from '../../domain/checkout';

/** Stripe Checkout (hosted payment page). Amounts are tax inclusive, in euros. */
export class StripePaymentGateway implements PaymentGateway {
  readonly provider = 'stripe';

  constructor(
    private readonly stripe: Stripe,
    private readonly requireTerms: boolean,
  ) {}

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
