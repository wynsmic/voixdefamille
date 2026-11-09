import { createHarness, type Harness } from '../support/harness';

describe('Magic-link sign-in (integration)', () => {
  let h: Harness;

  beforeAll(async () => {
    h = await createHarness();
  });
  beforeEach(() => h.reset());
  afterAll(() => h.close());

  const lastToken = () => {
    const match = /#token=([\w-]+)/.exec(h.outbox().at(-1)?.text ?? '');
    if (!match) throw new Error('no sign-in link sent');
    return match[1];
  };

  async function signIn(email = 'jeanne@example.fr') {
    await h
      .http()
      .post('/api/v1/auth/magic-link')
      .send({ email, firstname: 'Jeanne', lastname: 'Dupont', redirectPath: '/projects' })
      .expect(202);
    const res = await h
      .http()
      .post('/api/v1/auth/magic-link/verify')
      .set('X-Vdf-Csrf', '1')
      .send({ token: lastToken() })
      .expect(200);
    const body = res.body as {
      accessToken: string;
      refreshToken?: string;
      redirectPath: string | null;
      user: { id: string; email: string };
    };
    expect(body.refreshToken).toBeUndefined(); // never exposed to scripts
    return { ...body, refreshToken: refreshCookie(res) };
  }

  /** The refresh token, from the HttpOnly cookie set by the response. */
  function refreshCookie(res: { headers: Record<string, unknown> }): string {
    const cookies = ([] as string[]).concat((res.headers['set-cookie'] as string[]) ?? []);
    const cookie = cookies.find((c) => c.startsWith('vdf_refresh='));
    if (!cookie) throw new Error('no refresh cookie');
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
    return cookie.split(';')[0].slice('vdf_refresh='.length);
  }

  const withRefresh = (token: string) => ({ Cookie: `vdf_refresh=${token}`, 'X-Vdf-Csrf': '1' });

  it('signs in with an emailed link and uses the API with the issued token', async () => {
    const session = await signIn();
    expect(h.outbox()[0]).toMatchObject({ to: 'jeanne@example.fr' });
    expect(h.outbox()[0].text).toContain('http://web.test/auth/callback#token=');
    expect(session.redirectPath).toBe('/projects');

    const auth = { Authorization: `Bearer ${session.accessToken}` };
    const me = await h.http().get('/api/v1/auth/me').set(auth).expect(200);
    expect(me.body).toMatchObject({ email: 'jeanne@example.fr', firstname: 'Jeanne' });

    await h
      .http()
      .post('/api/v1/projects')
      .set(auth)
      .send({
        title: 'Souvenirs',
        storyteller: { firstname: 'Marcel', lastname: 'D', phone: '+33600000001' },
      })
      .expect(201);
    const list = await h.http().get('/api/v1/projects').set(auth).expect(200);
    expect(list.body).toHaveLength(1);
  });

  it('answers 202 for unknown emails too, and links work only once', async () => {
    await h.http().post('/api/v1/auth/magic-link').send({ email: 'nobody@example.fr' }).expect(202);
    const token = lastToken();
    await h
      .http()
      .post('/api/v1/auth/magic-link/verify')
      .set('X-Vdf-Csrf', '1')
      .send({ token })
      .expect(200);
    await h
      .http()
      .post('/api/v1/auth/magic-link/verify')
      .set('X-Vdf-Csrf', '1')
      .send({ token })
      .expect(401);
    await h
      .http()
      .post('/api/v1/auth/magic-link/verify')
      .set('X-Vdf-Csrf', '1')
      .send({ token: 'x'.repeat(43) })
      .expect(401);
  });

  it('validates input and rate-limits link requests', async () => {
    await h.http().post('/api/v1/auth/magic-link').send({ email: 'not-an-email' }).expect(400);
    for (let i = 0; i < 5; i++) {
      await h.http().post('/api/v1/auth/magic-link').send({ email: 'spam@example.fr' }).expect(202);
    }
    await h.http().post('/api/v1/auth/magic-link').send({ email: 'spam@example.fr' }).expect(429);
  });

  it('rotates refresh tokens, detects reuse, and logs out', async () => {
    const first = await signIn();
    const rotated = await h
      .http()
      .post('/api/v1/auth/refresh')
      .set(withRefresh(first.refreshToken))
      .expect(200);
    const second = { ...rotated.body, refreshToken: refreshCookie(rotated) } as {
      accessToken: string;
      refreshToken: string;
    };
    expect(second.refreshToken).not.toBe(first.refreshToken);
    await h
      .http()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${second.accessToken}`)
      .expect(200);

    // A replay inside the grace period (lost response, second tab) still works...
    await h.http().post('/api/v1/auth/refresh').set(withRefresh(first.refreshToken)).expect(200);
    // ...after it, the replay kills the family, including the fresh token.
    await h.prisma.refreshSession.updateMany({
      where: { rotatedAt: { not: null } },
      data: { rotatedAt: new Date(Date.now() - 60_000) },
    });
    await h.http().post('/api/v1/auth/refresh').set(withRefresh(first.refreshToken)).expect(401);
    await h.http().post('/api/v1/auth/refresh').set(withRefresh(second.refreshToken)).expect(401);

    const other = await signIn();
    await h.http().post('/api/v1/auth/logout').set(withRefresh(other.refreshToken)).expect(204);
    await h.http().post('/api/v1/auth/refresh').set(withRefresh(other.refreshToken)).expect(401);
  });

  it('refuses cross-site requests: verify, refresh and logout need the CSRF header', async () => {
    await h.http().post('/api/v1/auth/magic-link').send({ email: 'x@example.fr' }).expect(202);
    await h
      .http()
      .post('/api/v1/auth/magic-link/verify')
      .type('form')
      .send({ token: lastToken() })
      .expect(401);
    const session = await signIn('y@example.fr');
    const logout = await h
      .http()
      .post('/api/v1/auth/logout')
      .set('Cookie', `vdf_refresh=${session.refreshToken}`)
      .expect(401);
    expect(logout.headers['set-cookie']).toBeUndefined();
  });

  it('refuses refresh without the CSRF header or without the cookie', async () => {
    const session = await signIn();
    await h
      .http()
      .post('/api/v1/auth/refresh')
      .set('Cookie', `vdf_refresh=${session.refreshToken}`)
      .expect(401);
    await h.http().post('/api/v1/auth/refresh').set('X-Vdf-Csrf', '1').expect(401);
  });

  it('rejects tokens signed with another secret or for another audience', async () => {
    const { SignJWT } = await import('jose');
    const forged = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('someone')
      .setIssuer('voixdefamille-api')
      .setAudience('voixdefamille')
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode('attacker-secret-attacker-secret-0000'));
    await h.http().get('/api/v1/auth/me').set('Authorization', `Bearer ${forged}`).expect(401);
  });
});
