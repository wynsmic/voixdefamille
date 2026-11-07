import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';
import { UnitOfWork } from '../../../../shared/persistence/unit-of-work';
import { giftCardCode, totalCents, type PricedLine } from '../../domain/catalogue';
import {
  type CheckoutStatus,
  type DueGiftCard,
  type ExistingCheckout,
  GIFT_SEND_LEASE_MS,
  GIFT_SEND_MAX_ATTEMPTS,
  type NewGiftOrder,
  type OrderRepository,
  type PaidOrder,
  type PriceFor,
  type PrintableGiftCard,
} from '../../domain/checkout';

/** Constant-time comparison of two secrets. */
function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** P2002 on exactly this column (meta mentions constrained fields as quoted names). */
const isUniqueViolation = (err: unknown, field: string) =>
  (err as { code?: string } | null)?.code === 'P2002' &&
  JSON.stringify((err as { meta?: unknown }).meta ?? '').includes(`"${field}"`);

const holdingSeat = (pendingSince: Date) => ({
  lines: { some: { sku: 'BOOK' as const } },
  OR: [
    { status: 'PAID' as const },
    { status: 'PENDING' as const, createdAt: { gte: pendingSince } },
  ],
});

@Injectable()
export class PrismaOrderRepository implements OrderRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uow: UnitOfWork,
  ) {}

  countPaidBookOrders(): Promise<number> {
    return this.prisma.order.count({
      where: { status: 'PAID', lines: { some: { sku: 'BOOK' } } },
    });
  }

  countBookOrdersHoldingSeat(pendingSince: Date): Promise<number> {
    return this.prisma.order.count({ where: holdingSeat(pendingSince) });
  }

  countRecentOrders(
    filter: { buyerEmail?: string; requestIp?: string },
    since: Date,
  ): Promise<number> {
    return this.prisma.order.count({ where: { ...filter, createdAt: { gte: since } } });
  }

  findByIdempotencyKey(key: string): Promise<ExistingCheckout | null> {
    return this.prisma.order
      .findUnique({ where: { idempotencyKey: key }, select: { id: true, checkoutUrl: true } })
      .then((o) => (o ? { orderId: o.id, checkoutUrl: o.checkoutUrl } : null));
  }

  async createGiftOrder(
    o: NewGiftOrder,
    priceFor: PriceFor,
    pendingHoldSince: Date,
  ): Promise<{ orderId: string; lines: PricedLine[]; totalCents: number }> {
    // A fresh code on each attempt: retried on the (rare) unique collision.
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          // One checkout at a time decides the founders price.
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('commerce:founders-seats'))`;
          const holding = await tx.order.count({ where: holdingSeat(pendingHoldSince) });
          const lines = priceFor(holding);
          const total = totalCents(lines);
          const order = await tx.order.create({
            data: {
              buyerEmail: o.buyerEmail,
              buyerName: o.buyerName,
              buyerUserId: o.buyerUserId,
              totalCents: total,
              provider: o.provider,
              idempotencyKey: o.idempotencyKey,
              requestIp: o.requestIp,
              attribution: o.attribution,
              lines: { create: lines.map((l) => ({ ...l })) },
            },
            select: { id: true, lines: { select: { id: true, sku: true } } },
          });
          const bookLine = order.lines.find((l) => l.sku === 'BOOK');
          if (!bookLine) throw new Error('A gift order needs a BOOK line');
          await tx.giftCard.create({
            data: {
              orderLineId: bookLine.id,
              code: giftCardCode(randomBytes(5)),
              printToken: randomBytes(32).toString('base64url'),
              status: 'PENDING',
              recipientName: o.gift.recipientName,
              senderName: o.gift.senderName,
              message: o.gift.message,
              sendToEmail: o.gift.sendToEmail,
              sendAt: o.gift.sendAt,
              expiresAt: o.gift.expiresAt,
            },
          });
          return { orderId: order.id, lines, totalCents: total };
        });
      } catch (err) {
        if (attempt < 3 && isUniqueViolation(err, 'code')) continue;
        throw err;
      }
    }
  }

  async setProviderSession(orderId: string, sessionId: string, checkoutUrl: string): Promise<void> {
    await this.prisma.order.update({
      where: { id: orderId },
      data: { providerSessionId: sessionId, checkoutUrl },
    });
  }

  async cancel(orderId: string): Promise<void> {
    await this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'CANCELLED', checkoutUrl: null },
    });
  }

  // ---- payment confirmation (called inside UnitOfWork.run by the webhook handler) ----

  async markPaid(
    orderId: string,
    providerPaymentRef: string | null,
    amountCents: number,
  ): Promise<PaidOrder | null> {
    const db = this.uow.client();
    // Serialise concurrent deliveries of the same order.
    await db.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId}::uuid FOR UPDATE`;
    const order = await db.order.findUnique({ where: { id: orderId }, select: { status: true } });
    if (!order) return null;
    const wasAlreadyPaid = ['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(order.status);
    if (!wasAlreadyPaid) {
      await db.order.update({
        where: { id: orderId },
        data: { status: 'PAID', paidAt: new Date(), providerPaymentRef, checkoutUrl: null },
      });
      await db.giftCard.updateMany({
        where: { orderLine: { orderId }, status: { in: ['PENDING', 'CANCELLED'] } },
        data: { status: 'ISSUED' },
      });
    }
    const paid = await this.findPaidOrder(orderId);
    return paid && { ...paid, wasAlreadyPaid, amountMismatch: paid.totalCents !== amountCents };
  }

  async expirePending(orderId: string): Promise<void> {
    const db = this.uow.client();
    const { count } = await db.order.updateMany({
      where: { id: orderId, status: 'PENDING' },
      data: { status: 'CANCELLED', checkoutUrl: null },
    });
    if (count > 0) {
      await db.giftCard.updateMany({
        where: { orderLine: { orderId }, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });
    }
  }

  async recordRefund(
    providerPaymentRef: string,
    refundedCents: number,
  ): Promise<{ orderId: string; refundedCents: number } | null> {
    const db = this.uow.client();
    await db.$queryRaw`SELECT "id" FROM "Order" WHERE "providerPaymentRef" = ${providerPaymentRef} FOR UPDATE`;
    const order = await db.order.findUnique({
      where: { providerPaymentRef },
      select: { id: true, totalCents: true, refundedCents: true },
    });
    if (!order) return null;
    // Events can arrive out of order: refunds only ever grow (amount_refunded is cumulative).
    const refunded = Math.min(Math.max(refundedCents, order.refundedCents), order.totalCents);
    const full = refunded >= order.totalCents;
    await db.order.update({
      where: { id: order.id },
      data: { refundedCents: refunded, status: full ? 'REFUNDED' : 'PARTIALLY_REFUNDED' },
    });
    if (full) {
      await db.giftCard.updateMany({
        where: { orderLine: { orderId: order.id }, status: 'ISSUED' },
        data: { status: 'CANCELLED' },
      });
    }
    return { orderId: order.id, refundedCents: refunded };
  }

  async findPaidOrder(orderId: string): Promise<PaidOrder | null> {
    const o = await this.uow.client().order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        buyerEmail: true,
        buyerName: true,
        totalCents: true,
        lines: {
          where: { sku: 'BOOK' },
          select: {
            giftCard: {
              select: {
                code: true,
                printToken: true,
                recipientName: true,
                senderName: true,
                message: true,
                sendToEmail: true,
                sendAt: true,
                expiresAt: true,
              },
            },
          },
        },
      },
    });
    if (!o || o.status !== 'PAID') return null;
    return {
      orderId: o.id,
      wasAlreadyPaid: true,
      amountMismatch: false,
      buyerEmail: o.buyerEmail,
      buyerName: o.buyerName,
      totalCents: o.totalCents,
      giftCard: o.lines[0]?.giftCard ?? null,
    };
  }

  async checkoutStatus(orderId: string, sessionId: string): Promise<CheckoutStatus | null> {
    const o = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        status: true,
        providerSessionId: true,
        lines: { where: { sku: 'BOOK' }, select: { giftCard: { select: { printToken: true } } } },
      },
    });
    if (!o?.providerSessionId || !sameSecret(o.providerSessionId, sessionId)) return null;
    return {
      status: o.status,
      printToken: o.status === 'PAID' ? (o.lines[0]?.giftCard?.printToken ?? null) : null,
    };
  }

  async findGiftCardByPrintToken(printToken: string): Promise<PrintableGiftCard | null> {
    const g = await this.prisma.giftCard.findUnique({
      where: { printToken },
      select: {
        code: true,
        recipientName: true,
        senderName: true,
        message: true,
        expiresAt: true,
        status: true,
      },
    });
    if (!g || (g.status !== 'ISSUED' && g.status !== 'REDEEMED')) return null;
    return { ...g, status: g.status };
  }

  async claimDueGiftCards(now: Date, limit: number): Promise<DueGiftCard[]> {
    const leaseUntil = new Date(now.getTime() + GIFT_SEND_LEASE_MS);
    const claimed = await this.prisma.$queryRaw<{ id: string }[]>`
      UPDATE "GiftCard" SET "nextSendAttemptAt" = ${leaseUntil}
      WHERE "id" IN (
        SELECT "id" FROM "GiftCard"
        WHERE "status" = 'ISSUED' AND "sentAt" IS NULL AND "sendToEmail" IS NOT NULL
          AND "sendAt" IS NOT NULL AND "sendAt" <= ${now}
          AND "sendAttempts" < ${GIFT_SEND_MAX_ATTEMPTS}
          AND ("nextSendAttemptAt" IS NULL OR "nextSendAttemptAt" <= ${now})
        ORDER BY COALESCE("nextSendAttemptAt", "sendAt")
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED)
      RETURNING "id"`;
    if (claimed.length === 0) return [];
    const cards = await this.prisma.giftCard.findMany({
      where: { id: { in: claimed.map((c) => c.id) } },
      select: {
        id: true,
        code: true,
        printToken: true,
        recipientName: true,
        senderName: true,
        message: true,
        sendToEmail: true,
        sendAt: true,
        expiresAt: true,
      },
    });
    return cards.filter((c): c is DueGiftCard => c.sendToEmail !== null);
  }

  async markGiftCardSent(giftCardId: string, at: Date): Promise<void> {
    await this.prisma.giftCard.update({
      where: { id: giftCardId },
      data: { sentAt: at, nextSendAttemptAt: null },
    });
  }

  async retryGiftCardLater(giftCardId: string, now: Date): Promise<number> {
    // One statement: attempts and the next try (2, 4, 8 … minutes, capped at 6 h) move together.
    const [row] = await this.prisma.$queryRaw<{ sendAttempts: number }[]>`
      UPDATE "GiftCard"
      SET "sendAttempts" = "sendAttempts" + 1,
          "nextSendAttemptAt" = ${now}::timestamptz
            + make_interval(mins => LEAST(power(2, "sendAttempts" + 1), 360)::int)
      WHERE "id" = ${giftCardId}::uuid
      RETURNING "sendAttempts"`;
    return row?.sendAttempts ?? 0;
  }
}
