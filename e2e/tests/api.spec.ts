import { expect, test } from '@playwright/test';
import { mintToken, runId } from '../support/auth';

const api = () => process.env.E2E_RESOLVED_API_URL!;

test('@smoke API is live and its database is reachable', async ({ request }) => {
  const res = await request.get(`${api()}/hb/ready`);
  expect(res.ok()).toBeTruthy();
  expect(await res.json()).toMatchObject({ status: 'ok', db: 'up' });
});

test('@smoke API rejects anonymous access to projects', async ({ request }) => {
  const res = await request.get(`${api()}/api/v1/projects`);
  expect(res.status()).toBe(401);
});

test('a family member can create a project, and nobody else can see it', async ({ request }) => {
  const owner = await mintToken(`e2e|owner-${runId}`);
  const stranger = await mintToken(`e2e|stranger-${runId}`);
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  for (const t of [owner, stranger]) {
    const sync = await request.post(`${api()}/api/v1/auth/sync`, {
      headers: auth(t),
      data: { firstname: 'E2E', lastname: 'Runner' },
    });
    expect(sync.status()).toBe(201);
  }

  const created = await request.post(`${api()}/api/v1/projects`, {
    headers: auth(owner),
    data: {
      title: `E2E ${runId}`,
      storyteller: {
        firstname: 'Jeanne',
        lastname: 'E2E',
        phone: `+3369${String(Date.now()).slice(-7)}`,
      },
    },
  });
  expect(created.status()).toBe(201);
  const project = await created.json();

  expect(
    (
      await request.get(`${api()}/api/v1/projects/${project.id}`, { headers: auth(owner) })
    ).status(),
  ).toBe(200);
  expect(
    (
      await request.get(`${api()}/api/v1/projects/${project.id}`, { headers: auth(stranger) })
    ).status(),
  ).toBe(404);

  // Clean up so staging data does not grow with every run.
  expect(
    (
      await request.delete(`${api()}/api/v1/projects/${project.id}`, { headers: auth(owner) })
    ).status(),
  ).toBe(204);
});
