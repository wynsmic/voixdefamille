import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV } from '../../../config/config.module';
import type { Env } from '../../../config/env';
import { MAILER, type Mailer } from '../../identity/domain/sign-in';
import { GIFT_SEND_MAX_ATTEMPTS, ORDER_REPOSITORY, type OrderRepository } from '../domain/checkout';
import { recipientGift } from './gift-mails';
import { printUrl } from './order-paid-mails.handler';

/**
 * Sends gift cards on the date chosen by the buyer (e.g. 24/12 08:00). A minute tick claims due
 * cards with a lease (SKIP LOCKED: several workers never send at once; a crash only delays),
 * retries failures with exponential backoff and gives up after a few attempts (error log → alarm).
 */
@Injectable()
export class GiftCardScheduler {
  private readonly logger = new Logger(GiftCardScheduler.name);
  private timer?: NodeJS.Timeout;
  private running?: Promise<unknown>;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(MAILER) private readonly mailer: Mailer,
  ) {}

  async runOnce(now = new Date()): Promise<number> {
    // Small batches: the whole batch is sent well within one lease.
    const due = await this.orders.claimDueGiftCards(now, 5);
    let sent = 0;
    for (const card of due) {
      try {
        await this.mailer.send({
          to: card.sendToEmail,
          ...recipientGift(card, printUrl(this.env, card.printToken)),
        });
      } catch (err) {
        const attempts = await this.orders.retryGiftCardLater(card.id, now);
        const msg = `Scheduled gift card ${card.id} not sent (attempt ${attempts}): ${(err as Error).message}`;
        if (attempts >= GIFT_SEND_MAX_ATTEMPTS) this.logger.error(`${msg} — giving up`);
        else this.logger.warn(msg);
        continue;
      }
      sent++;
      // The e-mail is out: a bookkeeping failure must not trigger a second sending.
      await this.orders
        .markGiftCardSent(card.id, new Date())
        .catch((err: Error) =>
          this.logger.error(`Gift card ${card.id} sent but not marked: ${err.message}`),
        );
    }
    return sent;
  }

  start(intervalMs = 60_000): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (this.running) return;
      this.running = this.runOnce()
        .catch((err: Error) => this.logger.error(`Gift card scheduler error: ${err.message}`))
        .finally(() => (this.running = undefined));
    }, intervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    await this.running;
  }
}
