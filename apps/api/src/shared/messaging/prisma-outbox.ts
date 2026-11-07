import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { newId } from '../domain/ids';
import { requestContext } from '../observability/request-context';
import { UnitOfWork } from '../persistence/unit-of-work';
import type { NewDomainEvent, Outbox } from './messaging';

@Injectable()
export class PrismaOutbox implements Outbox {
  constructor(private readonly uow: UnitOfWork) {}

  async append(...events: NewDomainEvent[]): Promise<void> {
    if (events.length === 0) return;
    const { correlationId } = requestContext.get();
    await this.uow.transaction().outboxEvent.createMany({
      data: events.map((e) => ({
        id: newId(),
        type: e.type,
        version: e.version ?? 1,
        aggregateType: e.aggregateType,
        aggregateId: e.aggregateId,
        payload: e.payload as Prisma.InputJsonValue,
        correlationId,
      })),
    });
  }
}
