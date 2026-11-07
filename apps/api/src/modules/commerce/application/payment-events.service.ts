import { Inject, Injectable, Logger } from '@nestjs/common';
import { INBOX, OUTBOX, type Inbox, type Outbox } from '../../../shared/messaging/messaging';
import { UnitOfWork } from '../../../shared/persistence/unit-of-work';
import {
  ORDER_REPOSITORY,
  type OrderRepository,
  PAYMENT_GATEWAY,
  type PaymentEvent,
  type PaymentGateway,
} from '../domain/checkout';

export const ORDER_PAID = 'commerce.order.paid';
export const ORDER_REFUNDED = 'commerce.order.refunded';

/**
 * Applies provider payment events exactly once (inbox), in the same transaction as the order
 * change and the outbox event that triggers e-mails.
 */
@Injectable()
export class PaymentEventsService {
  private readonly logger = new Logger(PaymentEventsService.name);

  constructor(
    private readonly uow: UnitOfWork,
    @Inject(INBOX) private readonly inbox: Inbox,
    @Inject(OUTBOX) private readonly outbox: Outbox,
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  parse(rawBody: Buffer, signature: string | undefined): PaymentEvent {
    return this.gateway.parseWebhook(rawBody, signature);
  }

  async apply(event: PaymentEvent): Promise<void> {
    if (event.kind === 'IGNORED') return;
    await this.uow.run(async () => {
      const first = await this.inbox.claim({
        source: this.gateway.provider,
        messageId: event.eventId,
        consumer: 'commerce.payments',
        payload: event,
      });
      if (!first) return;

      switch (event.kind) {
        case 'CHECKOUT_COMPLETED': {
          const paid = await this.orders.markPaid(
            event.orderId,
            event.providerPaymentRef,
            event.amountTotalCents,
          );
          if (!paid) {
            this.logger.error(
              `Payment for an unknown or refunded order ${event.orderId} (event ${event.eventId})`,
            );
            return;
          }
          if (paid.amountMismatch) {
            this.logger.error(
              `Order ${paid.orderId}: paid ${event.amountTotalCents} cents, expected ${paid.totalCents}`,
            );
          }
          if (!paid.wasAlreadyPaid) {
            await this.outbox.append({
              type: ORDER_PAID,
              aggregateType: 'Order',
              aggregateId: paid.orderId,
              payload: { orderId: paid.orderId },
            });
          }
          return;
        }
        case 'CHECKOUT_EXPIRED':
          await this.orders.expirePending(event.orderId);
          return;
        case 'REFUNDED': {
          const refund = await this.orders.recordRefund(
            event.providerPaymentRef,
            event.amountRefundedCents,
          );
          if (refund) {
            await this.outbox.append({
              type: ORDER_REFUNDED,
              aggregateType: 'Order',
              aggregateId: refund.orderId,
              payload: refund,
            });
          }
          return;
        }
      }
    });
  }
}
