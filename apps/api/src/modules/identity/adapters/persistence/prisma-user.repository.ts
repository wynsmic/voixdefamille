import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';
import type { IdentityProfile, User, UserRepository } from '../../domain/user';

/**
 * Legacy rows were all written with provider = 'google' (the only provider
 * at the time). Keep the constant until a data migration renames it.
 */
const PROVIDER = 'google';

const USER_FIELDS = {
  id: true,
  firstname: true,
  lastname: true,
  email: true,
  phone: true,
} as const;

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findBySub(sub: string): Promise<User | null> {
    const link = await this.prisma.authProvider.findUnique({
      where: {
        provider_providerUserId: { provider: PROVIDER, providerUserId: sub },
      },
      select: { user: { select: USER_FIELDS } },
    });
    return link?.user ?? null;
  }

  createWithIdentity(sub: string, email: string | null, profile: IdentityProfile): Promise<User> {
    return this.prisma.user.create({
      data: {
        email,
        firstname: profile.firstname,
        lastname: profile.lastname,
        phone: profile.phone ?? null,
        authProviders: { create: { provider: PROVIDER, providerUserId: sub } },
      },
      select: USER_FIELDS,
    });
  }
}
