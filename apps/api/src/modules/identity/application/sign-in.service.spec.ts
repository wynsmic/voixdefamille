import type { Env } from '../../../config/env';
import { validateEnv } from '../../../config/env';
import { RateLimitedError, UnauthenticatedError } from '../../../shared/domain/errors';
import { AccessTokens } from './access-tokens';
import {
  InMemoryLoginTokens,
  InMemoryRefreshSessions,
  InMemoryUsers,
  OutboxMailer,
} from './identity.fakes';
import { SignInService } from './sign-in.service';

function setup() {
  const env: Env = validateEnv({
    POSTGRES_URL: 'postgresql://u:p@localhost:5432/db',
    AUTH_JWT_SECRET: 's'.repeat(32),
    WEB_APP_URL: 'https://app.memori.test/',
  });
  const users = new InMemoryUsers();
  const tokens = new InMemoryLoginTokens();
  const sessions = new InMemoryRefreshSessions();
  const mailer = new OutboxMailer();
  const accessTokens = new AccessTokens(env);
  const service = new SignInService(env, tokens, sessions, users, mailer, accessTokens);
  return { service, users, tokens, sessions, mailer, accessTokens };
}

describe('SignInService', () => {
  afterEach(() => jest.useRealTimers());

  it('emails a single-use link whose token sits in the URL fragment', async () => {
    const { service, mailer, tokens } = setup();
    await service.requestLink({ email: '  Jeanne@Example.FR ', firstname: 'Jeanne' });

    expect(mailer.sent[0].to).toBe('jeanne@example.fr');
    expect(mailer.sent[0].text).toMatch(/^https:\/\/app\.memori\.test\/auth\/callback#token=/m);
    const token = mailer.lastToken();
    expect(tokens.tokens[0].tokenHash).not.toContain(token); // stored hashed

    const signedIn = await service.verifyLink(token);
    expect(signedIn.user).toMatchObject({ email: 'jeanne@example.fr', firstname: 'Jeanne' });
    await expect(service.verifyLink(token)).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it('reuses the existing account for a known email (case-insensitive)', async () => {
    const { service, mailer, users } = setup();
    const existing = await users.createFromEmail('jeanne@example.fr', {
      firstname: 'Jeanne',
      lastname: 'D',
    });
    await service.requestLink({ email: 'JEANNE@example.fr' });
    const { user } = await service.verifyLink(mailer.lastToken());
    expect(user.id).toBe(existing.id);
    expect(users.users).toHaveLength(1);
  });

  it('rejects expired links', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-07T10:00:00Z') });
    const { service, mailer } = setup();
    await service.requestLink({ email: 'a@b.test' });
    jest.setSystemTime(new Date('2026-11-07T10:16:00Z'));
    await expect(service.verifyLink(mailer.lastToken())).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it('keeps only safe relative redirect paths', async () => {
    const { service, mailer } = setup();
    await service.requestLink({ email: 'a@b.test', redirectPath: '/projects/1' });
    expect((await service.verifyLink(mailer.lastToken())).redirectPath).toBe('/projects/1');
    for (const evil of ['//evil.test', 'https://evil.test', '/\\evil.test']) {
      await service.requestLink({ email: `x${evil.length}@b.test`, redirectPath: evil });
      expect((await service.verifyLink(mailer.lastToken())).redirectPath).toBeNull();
    }
  });

  it('rate-limits per email and per IP', async () => {
    const { service } = setup();
    for (let i = 0; i < 5; i++) await service.requestLink({ email: 'a@b.test' });
    await expect(service.requestLink({ email: 'a@b.test' })).rejects.toBeInstanceOf(
      RateLimitedError,
    );
    for (let i = 0; i < 20; i++)
      await service.requestLink({ email: `u${i}@b.test`, requestIp: '1.2.3.4' });
    await expect(
      service.requestLink({ email: 'fresh@b.test', requestIp: '1.2.3.4' }),
    ).rejects.toBeInstanceOf(RateLimitedError);
    await expect(
      service.requestLink({ email: 'fresh@b.test', requestIp: '5.6.7.8' }),
    ).resolves.toBeUndefined();
  });

  it('issues access tokens for the signed-in user', async () => {
    const { service, mailer, accessTokens } = setup();
    await service.requestLink({ email: 'a@b.test' });
    const { accessToken, user } = await service.verifyLink(mailer.lastToken());
    await expect(accessTokens.verify(accessToken)).resolves.toMatchObject({ sub: user.id });
  });

  it('rotates refresh tokens and revokes the family when a rotated token is reused', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-07T10:00:00Z') });
    const { service, mailer } = setup();
    await service.requestLink({ email: 'a@b.test' });
    const first = await service.verifyLink(mailer.lastToken());

    const second = await service.refresh(first.refreshToken);
    expect(second.refreshToken).not.toBe(first.refreshToken);

    // Within the grace period (lost response, second tab) the old token still works.
    jest.setSystemTime(new Date('2026-11-07T10:00:10Z'));
    await expect(service.refresh(first.refreshToken)).resolves.toMatchObject({
      accessToken: expect.any(String),
    });
    jest.setSystemTime(new Date('2026-11-07T10:01:00Z'));

    // Attacker replays the stolen first token: everything in the family dies.
    await expect(service.refresh(first.refreshToken)).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(service.refresh(second.refreshToken)).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it('logout revokes the session family', async () => {
    const { service, mailer } = setup();
    await service.requestLink({ email: 'a@b.test' });
    const { refreshToken } = await service.verifyLink(mailer.lastToken());
    await service.logout(refreshToken);
    await expect(service.refresh(refreshToken)).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(service.logout('unknown-token')).resolves.toBeUndefined();
  });
});
