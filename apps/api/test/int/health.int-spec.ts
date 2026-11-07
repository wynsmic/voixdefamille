import { createHarness, type Harness } from '../support/harness';

describe('Health (integration)', () => {
  let h: Harness;
  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(() => h.close());

  it('reports liveness and database readiness', async () => {
    await h.http().get('/hb').expect(200, { status: 'ok', version: 'dev' });
    const ready = await h.http().get('/hb/ready').expect(200);
    expect(ready.body).toMatchObject({ status: 'ok', db: 'up' });
  });

  it('serves the API under /api/v1 only; health checks stay at the root', async () => {
    await h.http().get('/api/v1/projects').expect(401);
    await h.http().get('/projects').expect(404);
    await h.http().get('/api/v1/hb').expect(404);
  });

  it('echoes a valid X-Request-Id and mints one otherwise', async () => {
    const echoed = await h.http().get('/hb').set('X-Request-Id', 'cf-abc123-req');
    expect(echoed.headers['x-request-id']).toBe('cf-abc123-req');
    const minted = await h.http().get('/hb').set('X-Request-Id', 'bad id with spaces <script>');
    expect(minted.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('applies the configured statement timeout to database sessions', async () => {
    const [row] = await h.prisma.$queryRaw<{ statement_timeout: string }[]>`SHOW statement_timeout`;
    expect(row.statement_timeout).toBe('15s');
  });

  it('sets security headers', async () => {
    const res = await h.http().get('/hb');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
