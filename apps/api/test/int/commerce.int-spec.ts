import { createHarness, type Harness } from '../support/harness';

describe('Commerce: catalogue and gift checkout (integration)', () => {
  let h: Harness;
  beforeAll(async () => {
    h = await createHarness();
  });
  beforeEach(() => h.reset());
  afterAll(() => h.close());

  const gift = {
    buyerEmail: ' Sophie@Example.FR ',
    buyerName: 'Sophie',
    recipientName: 'Monique',
    message: 'Bon anniversaire maman',
    extraCopies: 2,
    attribution: { utm_source: 'meta', utm_campaign: 'noel', evil: 'x'.repeat(10) },
  };

  it('shows the founders price while seats remain', async () => {
    const { body } = await h.http().get('/api/v1/catalogue').expect(200);
    expect(body).toEqual({
      checkoutOpen: true,
      book: { priceCents: 29000, founders: true, foundersSeatsLeft: 20 },
      extraCopyCents: 3900,
    });
  });

  it('creates a pending order with lines and a pending gift card, then hands over to the provider', async () => {
    const { body } = await h.http().post('/api/v1/checkout/gift').send(gift).expect(201);
    expect(body.checkoutUrl).toBe(
      `http://web.test/offrir/merci?commande=${body.orderId}&session_id=fake_${body.orderId}&paiement=simule`,
    );
    const order = await h.prisma.order.findUniqueOrThrow({
      where: { id: body.orderId },
      include: { lines: { include: { giftCard: true } } },
    });
    expect(order).toMatchObject({
      status: 'PENDING',
      buyerEmail: 'sophie@example.fr',
      totalCents: 29000 + 2 * 3900,
      provider: 'fake',
      providerSessionId: `fake_${body.orderId}`,
      attribution: { utm_source: 'meta', utm_campaign: 'noel' },
    });
    const book = order.lines.find((l) => l.sku === 'BOOK')!;
    expect(book.giftCard).toMatchObject({
      status: 'PENDING',
      recipientName: 'Monique',
      message: 'Bon anniversaire maman',
    });
    expect(book.giftCard!.code).toMatch(/^VDF-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  });

  it('replays an idempotent request without creating a second order', async () => {
    const send = () =>
      h.http().post('/api/v1/checkout/gift').set('Idempotency-Key', 'client-key-123').send(gift);
    const first = await send().expect(201);
    const second = await send().expect(201);
    expect(second.body).toEqual(first.body);
    expect(await h.prisma.order.count()).toBe(1);
  });

  it('rate-limits checkouts per buyer email', async () => {
    for (let i = 0; i < 5; i++) {
      await h.http().post('/api/v1/checkout/gift').send(gift).expect(201);
    }
    await h.http().post('/api/v1/checkout/gift').send(gift).expect(429);
  });

  it('validates the request', async () => {
    await h
      .http()
      .post('/api/v1/checkout/gift')
      .send({ ...gift, buyerEmail: 'nope' })
      .expect(400);
    await h
      .http()
      .post('/api/v1/checkout/gift')
      .send({ ...gift, recipientName: '' })
      .expect(400);
    await h
      .http()
      .post('/api/v1/checkout/gift')
      .send({ ...gift, extraCopies: 9 })
      .expect(400);
    await h
      .http()
      .post('/api/v1/checkout/gift')
      .send({ ...gift, sendAt: '2020-01-01T00:00:00Z' })
      .expect(400);
    await h
      .http()
      .post('/api/v1/checkout/gift')
      .send({ ...gift, recipientName: '   ' })
      .expect(400);
    await h
      .http()
      .post('/api/v1/checkout/gift')
      .send({ ...gift, sendAt: '2099-01-01T08:00:00+01:00' })
      .expect(400); // too far ahead and no recipient e-mail
    await h
      .http()
      .post('/api/v1/checkout/gift')
      .send({ ...gift, sendToEmail: 'm@example.fr', sendAt: '2027-01-01T08:00:00' })
      .expect(400); // no offset
    expect(await h.prisma.order.count()).toBe(0);
  });
});
