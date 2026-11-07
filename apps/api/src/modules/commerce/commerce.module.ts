import { Module, OnModuleInit } from '@nestjs/common';
import { InProcessEventBus } from '../../shared/messaging/in-process-event-bus';
import { InProcessJobQueue } from '../../shared/messaging/in-process-job-queue';
import { IdentityModule } from '../identity/identity.module';
import { PaymentWebhookController } from './adapters/http/payment-webhook.controller';
import {
  BuyerConfirmationJob,
  GiftRecipientJob,
  OrderPaidMailsHandler,
} from './application/order-paid-mails.handler';
import { PaymentEventsService } from './application/payment-events.service';
import Stripe from 'stripe';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { CommerceController } from './adapters/http/commerce.controller';
import { FakePaymentGateway } from './adapters/payment/fake-payment.gateway';
import { StripePaymentGateway } from './adapters/payment/stripe-payment.gateway';
import { PrismaOrderRepository } from './adapters/persistence/prisma-order.repository';
import { CheckoutService } from './application/checkout.service';
import { ORDER_REPOSITORY, PAYMENT_GATEWAY } from './domain/checkout';

@Module({
  imports: [IdentityModule],
  controllers: [CommerceController, PaymentWebhookController],
  providers: [
    CheckoutService,
    PaymentEventsService,
    OrderPaidMailsHandler,
    BuyerConfirmationJob,
    GiftRecipientJob,
    { provide: ORDER_REPOSITORY, useClass: PrismaOrderRepository },
    {
      provide: PAYMENT_GATEWAY,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.PAYMENT_PROVIDER === 'stripe'
          ? new StripePaymentGateway(
              new Stripe(env.STRIPE_SECRET_KEY!),
              env.STRIPE_REQUIRE_TERMS,
              env.STRIPE_WEBHOOK_SECRET!,
            )
          : new FakePaymentGateway(env.NODE_ENV === 'development' || env.NODE_ENV === 'test'),
    },
  ],
  exports: [CheckoutService, ORDER_REPOSITORY, PAYMENT_GATEWAY],
})
export class CommerceModule implements OnModuleInit {
  constructor(
    private readonly bus: InProcessEventBus,
    private readonly orderPaidMails: OrderPaidMailsHandler,
    private readonly jobs: InProcessJobQueue,
    private readonly buyerConfirmation: BuyerConfirmationJob,
    private readonly giftRecipient: GiftRecipientJob,
  ) {}

  onModuleInit() {
    this.bus.subscribe(this.orderPaidMails);
    this.jobs.register(this.buyerConfirmation);
    this.jobs.register(this.giftRecipient);
  }
}
