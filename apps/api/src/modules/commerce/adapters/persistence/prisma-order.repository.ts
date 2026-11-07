import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';
import { giftCardCode, totalCents, type PricedLine } from '../../domain/catalogue';
import type {
  ExistingCheckout,
  NewGiftOrder,
  OrderRepository,
  PriceFor,
} from '../../domain/checkout';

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
  constructor(private readonly prisma: PrismaService) {}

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
}
