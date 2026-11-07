import { Injectable, Logger } from '@nestjs/common';
import type { DomainEvent, EventHandler, EventPublisher } from './messaging';

/** Stage 1 publisher: dispatches outbox events to handlers in the same process. */
@Injectable()
export class InProcessEventBus implements EventPublisher {
  private readonly logger = new Logger(InProcessEventBus.name);
  private readonly handlers: EventHandler[] = [];

  subscribe(handler: EventHandler): void {
    this.handlers.push(handler);
  }

  async publish(event: DomainEvent): Promise<void> {
    const targets = this.handlers.filter((h) => h.eventTypes.includes(event.type));
    const failures: string[] = [];
    for (const handler of targets) {
      try {
        await handler.handle(event);
      } catch (err) {
        failures.push(`${handler.consumer}: ${(err as Error).message}`);
        this.logger.error(`Handler ${handler.consumer} failed on ${event.type} ${event.id}`);
      }
    }
    // The event stays unpublished and is retried; handlers that succeeded dedupe via the inbox.
    if (failures.length > 0) throw new Error(failures.join('; '));
  }
}
