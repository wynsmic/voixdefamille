import { expect, test } from '@playwright/test';
import { mintToken, runId } from '../support/auth';

const api = () => process.env.E2E_RESOLVED_API_URL!;
const target = process.env.E2E_TARGET ?? 'local';

test('@smoke web app loads', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.ok()).toBeTruthy();
  await expect(page).toHaveTitle(/Voix de Famille/);
});

test('a signed-in user sees their projects', async ({ page, request }) => {
  // Local/CI builds embed the dev token (VITE_AUTH_MODE=mock); staging builds
  // accept a token injected in localStorage (VITE_ALLOW_TEST_TOKEN=true).
  const sub = target === 'local' ? 'mock|localdev' : `e2e|web-${runId}`;
  const token = await mintToken(sub);
  const auth = { Authorization: `Bearer ${token}` };
  await request.post(`${api()}/api/v1/auth/sync`, {
    headers: auth,
    data: { firstname: 'Web', lastname: 'E2E' },
  });
  const title = `Web E2E ${runId}`;
  const created = await request.post(`${api()}/api/v1/projects`, {
    headers: auth,
    data: {
      title,
      storyteller: {
        firstname: 'Paul',
        lastname: 'E2E',
        phone: `+3368${String(Date.now()).slice(-7)}`,
      },
    },
  });
  expect(created.status()).toBe(201);
  const project = await created.json();

  if (target !== 'local') {
    await page.addInitScript((t) => window.localStorage.setItem('memori:test-token', t), token);
  }
  await page.goto('/');
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  await request.delete(`${api()}/api/v1/projects/${project.id}`, { headers: auth });
});
