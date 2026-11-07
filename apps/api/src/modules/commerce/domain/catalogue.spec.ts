import {
  BOOK_FOUNDERS_PRICE_CENTS,
  BOOK_PRICE_CENTS,
  FOUNDERS_SEATS,
  giftCardCode,
  priceGift,
  totalCents,
} from './catalogue';

describe('catalogue', () => {
  it('sells the first founders seats at the founders price, then the full price', () => {
    expect(priceGift(0, 0)[0].unitPriceCents).toBe(BOOK_FOUNDERS_PRICE_CENTS);
    expect(priceGift(FOUNDERS_SEATS - 1, 0)[0].unitPriceCents).toBe(BOOK_FOUNDERS_PRICE_CENTS);
    expect(priceGift(FOUNDERS_SEATS, 0)[0].unitPriceCents).toBe(BOOK_PRICE_CENTS);
  });

  it('adds extra copies at 5.5 % VAT and totals tax inclusive', () => {
    const lines = priceGift(0, 2);
    expect(lines).toEqual([
      expect.objectContaining({ sku: 'BOOK', quantity: 1, vatRateBp: 550 }),
      expect.objectContaining({
        sku: 'EXTRA_COPY',
        quantity: 2,
        unitPriceCents: 3900,
        vatRateBp: 550,
      }),
    ]);
    expect(totalCents(lines)).toBe(29000 + 2 * 3900);
  });

  it('generates readable gift codes without ambiguous letters', () => {
    expect(giftCardCode(new Uint8Array([0, 0, 0, 0, 0]))).toBe('VDF-0000-0000');
    expect(giftCardCode(new Uint8Array([255, 255, 255, 255, 255]))).toBe('VDF-ZZZZ-ZZZZ');
    const code = giftCardCode(crypto.getRandomValues(new Uint8Array(5)));
    expect(code).toMatch(/^VDF-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
  });
});
