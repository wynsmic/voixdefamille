import { Injectable, Logger } from '@nestjs/common';
import type { MailMessage, Mailer } from '../../domain/sign-in';

/**
 * Local dev and tests only (production refuses MAIL_TRANSPORT=log): keeps the
 * last messages in memory for tests and logs them so developers can click links.
 */
@Injectable()
export class LogMailer implements Mailer {
  private readonly logger = new Logger('Mail');
  readonly outbox: MailMessage[] = [];

  async send(message: MailMessage): Promise<void> {
    this.outbox.push(message);
    if (this.outbox.length > 50) this.outbox.shift();
    this.logger.log(`To ${message.to}: ${message.subject}\n${message.text}`);
    return Promise.resolve();
  }
}
