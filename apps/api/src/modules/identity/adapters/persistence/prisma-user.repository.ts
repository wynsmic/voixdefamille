import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';
import type { IdentityProfile, User, UserRepository } from '../../domain/user';

/** Identity links of the non-production test issuer (ADR 0005). */
const TEST_PROVIDER = 'test';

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

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id }, select: USER_FIELDS });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: USER_FIELDS,
      orderBy: { createdAt: 'asc' },
    });
  }

  async createFromEmail(email: string, profile: IdentityProfile): Promise<User> {
    try {
      return await this.prisma.user.create({
        data: {
          email,
          firstname: profile.firstname,
          lastname: profile.lastname,
          phone: profile.phone ?? null,
        },
        select: USER_FIELDS,
      });
    } catch (err) {
      // Two first sign-ins verified at once: the other one created the user.
      const existing = isUniqueViolation(err) ? await this.findByEmail(email) : null;
      if (existing) return existing;
      throw err;
    }
  }

  async findByTestSubject(sub: string): Promise<User | null> {
    const link = await this.prisma.authProvider.findUnique({
      where: {
        provider_providerUserId: { provider: TEST_PROVIDER, providerUserId: sub },
      },
      select: { user: { select: USER_FIELDS } },
    });
    return link?.user ?? null;
  }

  createWithTestSubject(
    sub: string,
    email: string | null,
    profile: IdentityProfile,
  ): Promise<User> {
    return this.prisma.user.create({
      data: {
        email,
        firstname: profile.firstname,
        lastname: profile.lastname,
        phone: profile.phone ?? null,
        authProviders: { create: { provider: TEST_PROVIDER, providerUserId: sub } },
      },
      select: USER_FIELDS,
    });
  }
}

function isUniqueViolation(err: unknown): boolean {
  return (err as { code?: string } | null)?.code === 'P2002';
}
