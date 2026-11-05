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

  it('sets security headers', async () => {
    const res = await h.http().get('/hb');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
