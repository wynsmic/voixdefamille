import { createHmac } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV } from '../../../config/config.module';
import type { Env } from '../../../config/env';
import { ConflictError, InvalidError, RateLimitedError } from '../../../shared/domain/errors';
import {
  bookUnitPrice,
  EXTRA_COPY_PRICE_CENTS,
  FOUNDERS_SEATS,
  GIFT_CARD_VALIDITY_DAYS,
  MAX_EXTRA_COPIES,
  priceGift,
} from '../domain/catalogue';
import {
  CHECKOUT_SESSION_MS,
  type GiftDetails,
  ORDER_REPOSITORY,
  type OrderRepository,
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from '../domain/checkout';

export interface GiftCheckoutRequest extends GiftDetails {
  buyerEmail: string;
  buyerName?: string;
  extraCopies?: number;
  attribution?: Record<string, string>;
  idempotencyKey?: string;
  requestIp?: string;
}

export interface Catalogue {
  checkoutOpen: boolean;
  book: { priceCents: number; founders: boolean; foundersSeatsLeft: number };
  extraCopyCents: number;
}

/** A pending order holds its founders seat at least as long as its payment session can be paid. */
export const CHECKOUT_HOLD_MS = CHECKOUT_SESSION_MS + 5 * 60 * 1000;
export const CHECKOUT_LIMITS = {
  perEmail: { max: 5, windowMs: 60 * 60 * 1000 },
  perIp: { max: 20, windowMs: 60 * 60 * 1000 },
};
const MAX_SEND_AHEAD_MS = 366 * 86_400_000;

@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  async catalogue(): Promise<Catalogue> {
    // Same rule as the checkout: pending orders hold their seat until their session expires.
    const held = await this.orders.countBookOrdersHoldingSeat(
      new Date(Date.now() - CHECKOUT_HOLD_MS),
    );
    const book = bookUnitPrice(held);
    return {
      checkoutOpen: this.env.CHECKOUT_ENABLED,
      book: {
        priceCents: book.cents,
        founders: book.founders,
        foundersSeatsLeft: Math.max(0, FOUNDERS_SEATS - held),
      },
      extraCopyCents: EXTRA_COPY_PRICE_CENTS,
    };
  }

  checkoutStatus(orderId: string, sessionId: string) {
    return this.orders.checkoutStatus(orderId, sessionId);
  }

  printableGiftCard(printToken: string) {
    return this.orders.findGiftCardByPrintToken(printToken);
  }

  /** Creates a pending order + gift card and returns the provider checkout URL. */
  async startGiftCheckout(
    req: GiftCheckoutRequest,
  ): Promise<{ orderId: string; checkoutUrl: string }> {
    if (!this.env.CHECKOUT_ENABLED) {
      throw new ConflictError('Les commandes ne sont pas encore ouvertes');
    }
    this.validate(req);
    // Rate limiting only needs equality: keep a keyed hash, not the address (personal data).
    req = { ...req, requestIp: req.requestIp ? this.hashIp(req.requestIp) : undefined };

    // Double submit or client retry: same answer, no second order.
    if (req.idempotencyKey) {
      const existing = await this.orders.findByIdempotencyKey(req.idempotencyKey);
      if (existing?.checkoutUrl)
        return { orderId: existing.orderId, checkoutUrl: existing.checkoutUrl };
      if (existing) throw new ConflictError('Cette commande a déjà été envoyée');
    }
    await this.enforceLimits(req);

    const now = Date.now();
    const buyerEmail = req.buyerEmail.trim().toLowerCase();
    const created = await this.createOrReplay(req, () =>
      this.orders.createGiftOrder(
        {
          buyerEmail,
          buyerName: req.buyerName?.trim() || undefined,
          provider: this.gateway.provider,
          idempotencyKey: req.idempotencyKey,
          requestIp: req.requestIp,
          attribution: req.attribution,
          gift: {
            recipientName: req.recipientName.trim(),
            senderName: req.senderName?.trim() || undefined,
            message: req.message?.trim() || undefined,
            sendToEmail: req.sendToEmail?.trim().toLowerCase() || undefined,
            sendAt: req.sendAt,
            expiresAt: new Date(now + GIFT_CARD_VALIDITY_DAYS * 86_400_000),
          },
        },
        (holding) => priceGift(holding, req.extraCopies ?? 0),
        new Date(now - CHECKOUT_HOLD_MS),
      ),
    );
    if ('replay' in created) return created.replay;
    const { orderId, lines } = created;

    const web = this.env.WEB_APP_URL.replace(/\/$/, '');
    try {
      const session = await this.gateway.createCheckout({
        orderId,
        lines: lines.map((l) => ({
          name: l.description,
          quantity: l.quantity,
          unitAmountCents: l.unitPriceCents,
        })),
        customerEmail: buyerEmail,
        successUrl: `${web}/offrir/merci?commande=${orderId}`,
        cancelUrl: `${web}/offrir`,
        idempotencyKey: `checkout-${orderId}`,
      });
      await this.orders.setProviderSession(orderId, session.sessionId, session.url);
      return { orderId, checkoutUrl: session.url };
    } catch (err) {
      this.logger.error(`Checkout session failed for order ${orderId}: ${(err as Error).message}`);
      await this.orders.cancel(orderId);
      throw err;
    }
  }

  /** Two concurrent requests with the same Idempotency-Key: the loser replays the winner. */
  private async createOrReplay<T>(
    req: GiftCheckoutRequest,
    create: () => Promise<T>,
  ): Promise<T | { replay: { orderId: string; checkoutUrl: string } }> {
    try {
      return await create();
    } catch (err) {
      const isKeyClash =
        req.idempotencyKey &&
        (err as { code?: string }).code === 'P2002' &&
        JSON.stringify((err as { meta?: unknown }).meta ?? '').includes('"idempotencyKey"');
      if (!isKeyClash) throw err;
      const existing = await this.orders.findByIdempotencyKey(req.idempotencyKey!);
      if (existing?.checkoutUrl) {
        return { replay: { orderId: existing.orderId, checkoutUrl: existing.checkoutUrl } };
      }
      throw new ConflictError('Cette commande est déjà en cours');
    }
  }

  private hashIp(ip: string): string {
    return createHmac('sha256', `ip:${this.env.AUTH_JWT_SECRET}`)
      .update(ip)
      .digest('base64url')
      .slice(0, 22);
  }

  private validate(req: GiftCheckoutRequest) {
    const extraCopies = req.extraCopies ?? 0;
    if (!Number.isInteger(extraCopies) || extraCopies < 0 || extraCopies > MAX_EXTRA_COPIES) {
      throw new InvalidError(`extraCopies must be between 0 and ${MAX_EXTRA_COPIES}`);
    }
    if (!req.recipientName.trim()) throw new InvalidError('recipientName is required');
    if (req.sendAt) {
      if (!req.sendToEmail) throw new InvalidError('sendAt requires sendToEmail');
      const t = req.sendAt.getTime();
      if (t < Date.now()) throw new InvalidError('sendAt must be in the future');
      if (t > Date.now() + MAX_SEND_AHEAD_MS) throw new InvalidError('sendAt is too far ahead');
    }
  }

  private async enforceLimits(req: GiftCheckoutRequest) {
    const now = Date.now();
    const [byEmail, byIp] = await Promise.all([
      this.orders.countRecentOrders(
        { buyerEmail: req.buyerEmail.trim().toLowerCase() },
        new Date(now - CHECKOUT_LIMITS.perEmail.windowMs),
      ),
      req.requestIp
        ? this.orders.countRecentOrders(
            { requestIp: req.requestIp },
            new Date(now - CHECKOUT_LIMITS.perIp.windowMs),
          )
        : Promise.resolve(0),
    ]);
    if (byEmail >= CHECKOUT_LIMITS.perEmail.max || byIp >= CHECKOUT_LIMITS.perIp.max) {
      throw new RateLimitedError('Trop de commandes en peu de temps — réessayez plus tard');
    }
  }
}
