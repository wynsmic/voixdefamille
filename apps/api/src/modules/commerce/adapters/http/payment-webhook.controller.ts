import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
  type RawBodyRequest,
} from '@nestjs/common';
import type { Request } from 'express';
import { PaymentEventsService } from '../../application/payment-events.service';
import { InvalidWebhookSignatureError } from '../../domain/checkout';

/** Provider → us. Public, authenticated by the signature over the raw body. */
@Controller('payments')
export class PaymentWebhookController {
  constructor(private readonly payments: PaymentEventsService) {}

  @Post('webhook')
  @HttpCode(200)
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') stripeSignature?: string,
    @Headers('x-fake-signature') fakeSignature?: string,
  ) {
    if (!req.rawBody) throw new BadRequestException('Raw body unavailable');
    let event;
    try {
      event = this.payments.parse(req.rawBody, stripeSignature ?? fakeSignature);
    } catch (err) {
      if (err instanceof InvalidWebhookSignatureError) {
        throw new BadRequestException('Invalid signature');
      }
      throw err;
    }
    await this.payments.apply(event);
    return { received: true };
  }
}
