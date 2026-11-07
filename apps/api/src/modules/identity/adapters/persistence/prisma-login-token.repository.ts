import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';
import type { ConsumedLoginToken, LoginTokenRepository, NewLoginToken } from '../../domain/sign-in';

@Injectable()
export class PrismaLoginTokenRepository implements LoginTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(token: NewLoginToken): Promise<void> {
    await this.prisma.loginToken.create({ data: token });
  }

  countSince(filter: { email?: string; requestIp?: string }, since: Date): Promise<number> {
    return this.prisma.loginToken.count({ where: { ...filter, createdAt: { gte: since } } });
  }

  async consume(tokenHash: string, now: Date): Promise<ConsumedLoginToken | null> {
    // Conditional update = single use even under concurrent clicks.
    const { count } = await this.prisma.loginToken.updateMany({
      where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (count === 0) return null;
    return this.prisma.loginToken.findUnique({
      where: { tokenHash },
      select: { email: true, firstname: true, lastname: true, redirectPath: true },
    });
  }
}
