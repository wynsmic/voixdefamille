import { Module } from '@nestjs/common';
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
  controllers: [CommerceController],
  providers: [
    CheckoutService,
    { provide: ORDER_REPOSITORY, useClass: PrismaOrderRepository },
    {
      provide: PAYMENT_GATEWAY,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.PAYMENT_PROVIDER === 'stripe'
          ? new StripePaymentGateway(new Stripe(env.STRIPE_SECRET_KEY!), env.STRIPE_REQUIRE_TERMS)
          : new FakePaymentGateway(),
    },
  ],
  exports: [CheckoutService, ORDER_REPOSITORY, PAYMENT_GATEWAY],
})
export class CommerceModule {}
