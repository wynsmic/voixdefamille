import { expect, test } from '@playwright/test';
import { mintToken, runId } from '../support/auth';

const api = () => process.env.E2E_RESOLVED_API_URL!;
const target = process.env.E2E_TARGET ?? 'local';

test('@smoke the public site presents the offer', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Le livre de sa vie, raconté de sa voix.' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Offrir', exact: true }).first().click();
  await expect(page).toHaveURL(/\/offrir$/);
  await expect(page.getByRole('heading', { name: 'Offrir le livre de sa vie' })).toBeVisible();
});

test('public pages fit a 360 px phone and the gift page cannot take orders yet', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/', '/offrir', '/cgv']) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  await page.goto('/offrir');
  await expect(page.getByRole('button', { name: 'Commander' })).toBeDisabled();
  await page.goto('/cgv');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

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
  await page.goto('/espace');
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  // Old links and phone layout of the family space.
  await page.goto(`/projects/${project.id}`);
  await expect(page).toHaveURL(new RegExp(`/espace/projets/${project.id}$`));
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/espace');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await request.delete(`${api()}/api/v1/projects/${project.id}`, { headers: auth });
});
