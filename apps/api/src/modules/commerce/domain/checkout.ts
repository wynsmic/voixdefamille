import type { PricedLine } from './catalogue';

export interface GiftDetails {
  recipientName: string;
  senderName?: string;
  message?: string;
  sendToEmail?: string;
  sendAt?: Date;
}

export interface NewGiftOrder {
  buyerEmail: string;
  buyerName?: string;
  buyerUserId?: string;
  provider: string;
  idempotencyKey?: string;
  requestIp?: string;
  attribution?: Record<string, string>;
  gift: GiftDetails & { expiresAt: Date };
}

/** Book orders holding a seat: paid, or pending and not yet expired. */
export type PriceFor = (bookOrdersHoldingSeat: number) => PricedLine[];

export interface ExistingCheckout {
  orderId: string;
  checkoutUrl: string | null;
}

export interface OrderRepository {
  countPaidBookOrders(): Promise<number>;
  /** Paid book orders plus pending ones still holding a seat. */
  countBookOrdersHoldingSeat(pendingSince: Date): Promise<number>;
  countRecentOrders(
    filter: { buyerEmail?: string; requestIp?: string },
    since: Date,
  ): Promise<number>;
  findByIdempotencyKey(key: string): Promise<ExistingCheckout | null>;
  /**
   * Order (PENDING) with its lines and a PENDING gift card, in one transaction. Seats are counted
   * under a lock so concurrent checkouts cannot oversell the founders price.
   */
  createGiftOrder(
    order: NewGiftOrder,
    priceFor: PriceFor,
    pendingHoldSince: Date,
  ): Promise<{ orderId: string; lines: PricedLine[]; totalCents: number }>;
  setProviderSession(orderId: string, sessionId: string, checkoutUrl: string): Promise<void>;
  cancel(orderId: string): Promise<void>;
  /** Payment confirmed (also after a cancellation: the money was taken, the order is honoured). */
  markPaid(
    orderId: string,
    providerPaymentRef: string | null,
    amountCents: number,
  ): Promise<PaidOrder | null>;
  expirePending(orderId: string): Promise<void>;
  /** Monotonic: never lowers the refunded amount or the status. */
  recordRefund(
    providerPaymentRef: string,
    refundedCents: number,
  ): Promise<{ orderId: string; refundedCents: number } | null>;
  findPaidOrder(orderId: string): Promise<PaidOrder | null>;
}

export interface CheckoutLine {
  name: string;
  quantity: number;
  unitAmountCents: number;
}

export interface CreateCheckoutInput {
  orderId: string;
  lines: CheckoutLine[];
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
  idempotencyKey: string;
}

/** Provider sessions live this long (Stripe minimum: 30 min after creation). */
export const CHECKOUT_SESSION_MS = 35 * 60 * 1000;

export type PaymentEvent =
  | {
      kind: 'CHECKOUT_COMPLETED';
      eventId: string;
      orderId: string;
      providerPaymentRef: string | null;
      amountTotalCents: number;
    }
  | { kind: 'CHECKOUT_EXPIRED'; eventId: string; orderId: string }
  | { kind: 'REFUNDED'; eventId: string; providerPaymentRef: string; amountRefundedCents: number }
  | { kind: 'IGNORED'; eventId: string; providerType: string };

export class InvalidWebhookSignatureError extends Error {}

/** Payment provider port (Stripe today; Adyen possible). */
export interface PaymentGateway {
  readonly provider: string;
  createCheckout(input: CreateCheckoutInput): Promise<{ sessionId: string; url: string }>;
  /** Verifies the signature on the raw body; throws InvalidWebhookSignatureError. */
  parseWebhook(rawBody: Buffer, signature: string | undefined): PaymentEvent;
}

export interface PaidOrder {
  orderId: string;
  wasAlreadyPaid: boolean;
  amountMismatch: boolean;
  buyerEmail: string;
  buyerName: string | null;
  totalCents: number;
  giftCard: {
    code: string;
    recipientName: string;
    senderName: string | null;
    message: string | null;
    sendToEmail: string | null;
    sendAt: Date | null;
    expiresAt: Date;
  } | null;
}

export const ORDER_REPOSITORY = Symbol('OrderRepository');
export const PAYMENT_GATEWAY = Symbol('PaymentGateway');
