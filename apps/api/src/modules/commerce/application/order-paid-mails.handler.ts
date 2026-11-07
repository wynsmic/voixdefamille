import { Inject, Injectable } from '@nestjs/common';
import { ENV } from '../../../config/config.module';
import type { Env } from '../../../config/env';
import {
  JOB_QUEUE,
  type DomainEvent,
  type EventHandler,
  type JobHandler,
  type JobQueue,
} from '../../../shared/messaging/messaging';
import { MAILER, type Mailer } from '../../identity/domain/sign-in';
import { ORDER_REPOSITORY, type OrderRepository } from '../domain/checkout';
import { buyerConfirmation, recipientGift } from './gift-mails';
import { ORDER_PAID } from './payment-events.service';

declare module '../../../shared/messaging/messaging' {
  interface JobMap {
    'commerce.mail.buyer-confirmation': { orderId: string };
    'commerce.mail.gift-recipient': { orderId: string };
  }
}

/**
 * On payment: one job per e-mail (own idempotency key, sent outside any transaction), so a
 * failing recipient e-mail never re-sends the buyer's confirmation.
 */
@Injectable()
export class OrderPaidMailsHandler implements EventHandler<
  DomainEvent<string, { orderId: string }>
> {
  readonly consumer = 'commerce.order-paid-mails';
  readonly eventTypes = [ORDER_PAID];

  constructor(@Inject(JOB_QUEUE) private readonly jobs: JobQueue) {}

  async handle(event: DomainEvent<string, { orderId: string }>): Promise<void> {
    const { orderId } = event.payload;
    await this.jobs.enqueue(
      'commerce.mail.buyer-confirmation',
      { orderId },
      {
        idempotencyKey: `${event.id}:buyer`,
      },
    );
    await this.jobs.enqueue(
      'commerce.mail.gift-recipient',
      { orderId },
      {
        idempotencyKey: `${event.id}:recipient`,
      },
    );
  }
}

/** Printable gift card page: a long random token, never the redemption code. */
export function printUrl(env: Env, printToken: string): string {
  return `${env.WEB_APP_URL.replace(/\/$/, '')}/bon-cadeau/${printToken}`;
}

abstract class GiftMailJob {
  constructor(
    protected readonly env: Env,
    protected readonly orders: OrderRepository,
    protected readonly mailer: Mailer,
  ) {}

  protected printUrl(printToken: string) {
    return printUrl(this.env, printToken);
  }
}

@Injectable()
export class BuyerConfirmationJob
  extends GiftMailJob
  implements JobHandler<'commerce.mail.buyer-confirmation'>
{
  readonly name = 'commerce.mail.buyer-confirmation' as const;

  constructor(
    @Inject(ENV) env: Env,
    @Inject(ORDER_REPOSITORY) orders: OrderRepository,
    @Inject(MAILER) mailer: Mailer,
  ) {
    super(env, orders, mailer);
  }

  async handle({ orderId }: { orderId: string }) {
    const order = await this.orders.findPaidOrder(orderId);
    if (!order?.giftCard) return;
    const gift = order.giftCard;
    await this.mailer.send({
      to: order.buyerEmail,
      ...buyerConfirmation(order, gift, this.printUrl(gift.printToken)),
    });
  }
}

/** Immediate sending only; a chosen date is handled by the gift-card scheduler (P10). */
@Injectable()
export class GiftRecipientJob
  extends GiftMailJob
  implements JobHandler<'commerce.mail.gift-recipient'>
{
  readonly name = 'commerce.mail.gift-recipient' as const;

  constructor(
    @Inject(ENV) env: Env,
    @Inject(ORDER_REPOSITORY) orders: OrderRepository,
    @Inject(MAILER) mailer: Mailer,
  ) {
    super(env, orders, mailer);
  }

  async handle({ orderId }: { orderId: string }) {
    const gift = (await this.orders.findPaidOrder(orderId))?.giftCard;
    if (!gift?.sendToEmail || gift.sendAt) return;
    await this.mailer.send({
      to: gift.sendToEmail,
      ...recipientGift(gift, this.printUrl(gift.printToken)),
    });
  }
}
