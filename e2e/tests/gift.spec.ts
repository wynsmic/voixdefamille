import { createHmac } from 'node:crypto';
import { expect, test } from '@playwright/test';

const api = () => process.env.E2E_RESOLVED_API_URL!;
const target = process.env.E2E_TARGET ?? 'local';

// Local only: confirms the payment with a signed fake webhook (refused in deployed environments).
test('a relative offers a gift card and prints it', async ({ page, request }) => {
  test.skip(target !== 'local', 'fake payment confirmation is local-only');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/offrir?utm_source=e2e');
  await page.getByLabel('Pour qui est ce livre ?').fill('Monique Le Goff');
  await page.getByLabel('Votre prénom').fill('Sophie');
  await page.getByLabel('Votre adresse e-mail').fill(`sophie+${Date.now()}@example.fr`);
  await page.getByLabel('Un mot sur le bon cadeau (facultatif)').fill('Joyeux anniversaire maman');
  // The price depends on founders seats already sold: ask the API, like the page does.
  const catalogue = (await (await request.get(`${api()}/api/v1/catalogue`)).json()) as {
    book: { priceCents: number };
  };
  const total = catalogue.book.priceCents;
  const pay = page.getByRole('button', { name: /^Payer/ });
  await expect(pay).toHaveText(
    new RegExp(
      (total / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 }).replace(/\s/g, '.'),
    ),
  );
  await pay.click();

  await expect(page).toHaveURL(/\/offrir\/merci\?commande=/);
  await expect(page.getByText('Nous confirmons votre paiement')).toBeVisible();
  const url = new URL(page.url());
  const orderId = url.searchParams.get('commande')!;

  const event = JSON.stringify({
    kind: 'CHECKOUT_COMPLETED',
    eventId: `evt_e2e_${orderId}`,
    orderId,
    providerPaymentRef: `pi_e2e_${orderId}`,
    amountTotalCents: total,
  });
  const signature = createHmac('sha256', 'fake-webhook-secret').update(event).digest('hex');
  const res = await request.post(`${api()}/api/v1/payments/webhook`, {
    headers: { 'Content-Type': 'application/json', 'X-Fake-Signature': signature },
    data: event,
  });
  expect(res.status()).toBe(200);

  await page.getByRole('link', { name: 'Voir et imprimer le bon cadeau' }).click();
  await expect(page.getByText('Pour Monique Le Goff')).toBeVisible();
  await expect(page.getByText(/VDF-[0-9A-Z]{4}-[0-9A-Z]{4}/)).toBeVisible();
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
