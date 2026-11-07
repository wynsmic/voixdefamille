import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Transform } from 'class-transformer';
import {
  IsISO8601,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CheckoutService } from '../../application/checkout.service';

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0009\u000B-\u001F\u007F]/g;
const cleanText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(CONTROL, '').trim() : value;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class GiftCheckoutDto {
  @Transform(trim) @IsEmail() @MaxLength(254) buyerEmail!: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(120) buyerName?: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(120) recipientName!: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(120) senderName?: string;
  /** Control characters (except new lines) are removed. */
  @IsOptional() @Transform(cleanText) @IsString() @MaxLength(600) message?: string;
  @IsOptional() @Transform(trim) @IsEmail() @MaxLength(254) sendToEmail?: string;
  /** ISO 8601 with an explicit offset (e.g. 2026-12-24T08:00:00+01:00). */
  @IsOptional() @IsISO8601({ strict: true }) @Matches(/(Z|[+-]\d{2}:\d{2})$/) sendAt?: string;
  @IsOptional() @IsInt() @Min(0) @Max(5) extraCopies?: number;
  /** utm_* and referrer: cost per channel without a tracking pixel. */
  @IsOptional() @IsObject() attribution?: Record<string, string>;
}

/** Public: anyone can see prices and buy a gift (no account needed). */
@Controller()
export class CommerceController {
  constructor(private readonly checkout: CheckoutService) {}

  /** Success page polling: requires the provider session id from the redirect URL. */
  @Get('orders/:id/status')
  @Header('Cache-Control', 'no-store')
  async orderStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('session_id') sessionId?: string,
  ) {
    const status =
      sessionId && sessionId.length <= 255
        ? await this.checkout.checkoutStatus(id, sessionId)
        : null;
    if (!status) throw new NotFoundException();
    return status;
  }

  @Get('gift-cards/:printToken')
  @Header('Cache-Control', 'no-store')
  async giftCard(@Param('printToken') printToken: string) {
    const card = /^[\w-]{40,64}$/.test(printToken)
      ? await this.checkout.printableGiftCard(printToken)
      : null;
    if (!card) throw new NotFoundException();
    return card;
  }

  @Get('catalogue')
  catalogue() {
    return this.checkout.catalogue();
  }

  @Post('checkout/gift')
  @HttpCode(201)
  startGiftCheckout(
    @Body() dto: GiftCheckoutDto,
    @Req() req: Request,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.checkout.startGiftCheckout({
      ...dto,
      sendAt: dto.sendAt ? new Date(dto.sendAt) : undefined,
      attribution: sanitizeAttribution(dto.attribution),
      idempotencyKey:
        idempotencyKey && /^[\w-]{8,100}$/.test(idempotencyKey) ? idempotencyKey : undefined,
      requestIp: req.ip,
    });
  }
}

const ATTRIBUTION_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'referrer',
];

function sanitizeAttribution(raw?: Record<string, unknown>): Record<string, string> | undefined {
  if (!raw) return undefined;
  const out: Record<string, string> = {};
  for (const key of ATTRIBUTION_KEYS) {
    const value = raw[key];
    if (typeof value === 'string' && value) out[key] = value.slice(0, 200);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
