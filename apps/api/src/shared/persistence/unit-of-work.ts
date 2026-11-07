import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

interface Scope {
  tx: Prisma.TransactionClient;
  afterCommit: (() => void)[];
}

/**
 * Transaction scope shared through AsyncLocalStorage: code inside `run` (repositories, outbox,
 * inbox) uses the same transaction without passing it around. Nested `run` joins the outer one.
 */
@Injectable()
export class UnitOfWork {
  private readonly storage = new AsyncLocalStorage<Scope>();

  constructor(private readonly prisma: PrismaService) {}

  async run<T>(work: () => Promise<T>, options: { timeoutMs?: number } = {}): Promise<T> {
    if (this.storage.getStore()) return work();
    const afterCommit: (() => void)[] = [];
    const result = await this.prisma.$transaction(
      (tx) => this.storage.run({ tx, afterCommit }, work),
      { timeout: options.timeoutMs ?? 10_000 },
    );
    afterCommit.forEach((fn) => fn());
    return result;
  }

  /** Runs `fn` once the current transaction has committed (immediately outside a transaction). */
  afterCommit(fn: () => void): void {
    const scope = this.storage.getStore();
    if (scope) scope.afterCommit.push(fn);
    else fn();
  }

  /** The active transaction, or the plain client outside a unit of work. */
  client(): Prisma.TransactionClient {
    return this.storage.getStore()?.tx ?? this.prisma;
  }

  /** The active transaction; throws when called outside `run`. */
  transaction(): Prisma.TransactionClient {
    const tx = this.storage.getStore()?.tx;
    if (!tx) throw new Error('This operation must run inside UnitOfWork.run()');
    return tx;
  }
}
