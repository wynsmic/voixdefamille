import { Injectable } from '@nestjs/common';
import { newId } from '../domain/ids';
import { UnitOfWork } from '../persistence/unit-of-work';
import type { Inbox, InboxEntry } from './messaging';

@Injectable()
export class PrismaInbox implements Inbox {
  constructor(private readonly uow: UnitOfWork) {}

  async claim(entry: InboxEntry): Promise<boolean> {
    const payload = entry.payload === undefined ? null : JSON.stringify(entry.payload);
    const inserted = await this.uow.transaction().$executeRaw`
      INSERT INTO "InboxMessage" ("id", "source", "messageId", "consumer", "payload", "processedAt")
      VALUES (${newId()}::uuid, ${entry.source}, ${entry.messageId}, ${entry.consumer},
              ${payload}::jsonb, now())
      ON CONFLICT ("source", "messageId", "consumer") DO NOTHING`;
    return inserted === 1;
  }

  async isProcessed(entry: Omit<InboxEntry, 'payload'>): Promise<boolean> {
    const row = await this.uow.client().inboxMessage.findUnique({
      where: { source_messageId_consumer: entry },
      select: { id: true },
    });
    return row !== null;
  }
}
