import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/errors';
import {
  IdentityProfile,
  Principal,
  User,
  USER_REPOSITORY,
  type UserRepository,
} from '../domain/user';

@Injectable()
export class IdentityService {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  /** Idempotent: first login creates the user, later calls return it unchanged. */
  async sync(principal: Principal, profile: IdentityProfile): Promise<User> {
    const existing = await this.users.findBySub(principal.sub);
    if (existing) return existing;
    const phone = profile.phone?.trim() ? profile.phone.trim() : null;
    return this.users.createWithIdentity(principal.sub, principal.email ?? null, {
      ...profile,
      phone,
    });
  }

  /** Resolves the caller to an internal user; callers must have synced first. */
  async requireUser(principal: Principal): Promise<User> {
    const user = await this.users.findBySub(principal.sub);
    if (!user) throw new NotFoundError('User not synced — call POST /auth/sync first');
    return user;
  }
}
