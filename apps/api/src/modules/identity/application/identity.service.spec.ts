import { NotFoundError } from '../../../shared/domain/errors';
import { InMemoryUsers } from './identity.fakes';
import { IdentityService } from './identity.service';

describe('IdentityService', () => {
  const testPrincipal = { sub: 'e2e|1', email: 'a@b.test', issuer: 'test' as const };

  it('creates test-issuer users on first sync and is idempotent afterwards', async () => {
    const service = new IdentityService(new InMemoryUsers());
    const first = await service.sync(testPrincipal, { firstname: 'A', lastname: 'B', phone: '' });
    const second = await service.sync(testPrincipal, { firstname: 'X', lastname: 'Y' });
    expect(second).toEqual(first);
    expect(first.phone).toBeNull(); // empty phone must not collide on the unique index
  });

  it('resolves session principals by user id and never creates them on sync', async () => {
    const repo = new InMemoryUsers();
    const user = await repo.createFromEmail('a@b.test', { firstname: 'A', lastname: 'B' });
    const service = new IdentityService(repo);
    await expect(service.requireUser({ sub: user.id, issuer: 'session' })).resolves.toEqual(user);
    await expect(
      service.sync({ sub: 'ghost', issuer: 'session' }, { firstname: 'G', lastname: 'H' }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(repo.users).toHaveLength(1);
  });

  it('a test subject equal to a user id does not resolve to that user', async () => {
    const repo = new InMemoryUsers();
    const user = await repo.createFromEmail('a@b.test', { firstname: 'A', lastname: 'B' });
    const service = new IdentityService(repo);
    await expect(service.requireUser({ sub: user.id, issuer: 'test' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
