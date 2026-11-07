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

  /**
   * Idempotent. Session principals always exist already (created at sign-in);
   * test-issuer principals are created on first call.
   */
  async sync(principal: Principal, profile: IdentityProfile): Promise<User> {
    const existing = await this.findUser(principal);
    if (existing) return existing;
    if (principal.issuer === 'session') throw new NotFoundError('User not found');
    const phone = profile.phone?.trim() ? profile.phone.trim() : null;
    return this.users.createWithTestSubject(principal.sub, principal.email ?? null, {
      ...profile,
      phone,
    });
  }

  /** Resolves the caller to an internal user. */
  async requireUser(principal: Principal): Promise<User> {
    const user = await this.findUser(principal);
    if (!user) throw new NotFoundError('User not found — sign in again');
    return user;
  }

  private findUser(principal: Principal): Promise<User | null> {
    return principal.issuer === 'session'
      ? this.users.findById(principal.sub)
      : this.users.findByTestSubject(principal.sub);
  }
}
