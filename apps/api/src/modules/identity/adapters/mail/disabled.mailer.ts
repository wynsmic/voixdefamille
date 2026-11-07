import { Injectable, Logger } from '@nestjs/common';
import type { MailMessage, Mailer } from '../../domain/sign-in';

/** Deployed environment without a verified sender: drops mail, never logs its content. */
@Injectable()
export class DisabledMailer implements Mailer {
  private readonly logger = new Logger('Mail');

  send(message: MailMessage): Promise<void> {
    this.logger.warn(`Email not sent (MAIL_TRANSPORT=disabled): ${message.subject}`);
    return Promise.resolve();
  }
}
