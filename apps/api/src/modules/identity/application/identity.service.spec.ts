import { NotFoundError } from '../../../shared/domain/errors';
import type { IdentityProfile, User, UserRepository } from '../domain/user';
import { IdentityService } from './identity.service';

class InMemoryUsers implements UserRepository {
  readonly bySub = new Map<string, User>();
  async findBySub(sub: string) {
    return this.bySub.get(sub) ?? null;
  }
  async createWithIdentity(sub: string, email: string | null, p: IdentityProfile) {
    const user: User = {
      id: `u${this.bySub.size + 1}`,
      email,
      firstname: p.firstname,
      lastname: p.lastname,
      phone: p.phone ?? null,
    };
    this.bySub.set(sub, user);
    return user;
  }
}

describe('IdentityService', () => {
  const principal = { sub: 'google-oauth2|1', email: 'a@b.test' };

  it('creates the user on first sync and is idempotent afterwards', async () => {
    const repo = new InMemoryUsers();
    const service = new IdentityService(repo);
    const first = await service.sync(principal, {
      firstname: 'A',
      lastname: 'B',
      phone: '',
    });
    const second = await service.sync(principal, {
      firstname: 'X',
      lastname: 'Y',
    });
    expect(second).toEqual(first);
    expect(first.phone).toBeNull(); // empty phone must not collide on the unique index
  });

  it('requireUser fails with NotFound for an unsynced caller', async () => {
    const service = new IdentityService(new InMemoryUsers());
    await expect(service.requireUser(principal)).rejects.toBeInstanceOf(NotFoundError);
  });
});
