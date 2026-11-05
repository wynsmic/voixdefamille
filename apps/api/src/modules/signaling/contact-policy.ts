import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface ContactPolicy {
  /** A user may call a phone only if its owner shares a project with them. */
  canContact(callerUserId: string, targetPhone: string): Promise<boolean>;
}

export const CONTACT_POLICY = Symbol('ContactPolicy');

@Injectable()
export class PrismaContactPolicy implements ContactPolicy {
  constructor(private readonly prisma: PrismaService) {}

  async canContact(callerUserId: string, targetPhone: string): Promise<boolean> {
    const shared = await this.prisma.projectMember.findFirst({
      where: {
        user: { phone: targetPhone },
        project: { members: { some: { userId: callerUserId } } },
      },
      select: { id: true },
    });
    return shared !== null;
  }
}
