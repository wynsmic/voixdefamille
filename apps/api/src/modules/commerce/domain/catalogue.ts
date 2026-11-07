/**
 * Launch offer (founder decision D2). Prices are tax inclusive, in cents.
 * Printed books are 5.5 % VAT in France.
 */
export const BOOK_PRICE_CENTS = 34_900;
export const BOOK_FOUNDERS_PRICE_CENTS = 29_000;
export const FOUNDERS_SEATS = 20;
export const EXTRA_COPY_PRICE_CENTS = 3_900;
export const BOOK_VAT_BP = 550;
export const MAX_EXTRA_COPIES = 5;
/** Gift cards stay redeemable two years. */
export const GIFT_CARD_VALIDITY_DAYS = 730;

export interface PricedLine {
  sku: 'BOOK' | 'EXTRA_COPY';
  description: string;
  quantity: number;
  unitPriceCents: number;
  vatRateBp: number;
}

export function bookUnitPrice(paidBookOrders: number): { cents: number; founders: boolean } {
  return paidBookOrders < FOUNDERS_SEATS
    ? { cents: BOOK_FOUNDERS_PRICE_CENTS, founders: true }
    : { cents: BOOK_PRICE_CENTS, founders: false };
}

export function priceGift(paidBookOrders: number, extraCopies: number): PricedLine[] {
  const book = bookUnitPrice(paidBookOrders);
  const lines: PricedLine[] = [
    {
      sku: 'BOOK',
      description: book.founders ? 'Le livre de sa vie — prix fondateurs' : 'Le livre de sa vie',
      quantity: 1,
      unitPriceCents: book.cents,
      vatRateBp: BOOK_VAT_BP,
    },
  ];
  if (extraCopies > 0) {
    lines.push({
      sku: 'EXTRA_COPY',
      description: 'Exemplaire supplémentaire',
      quantity: extraCopies,
      unitPriceCents: EXTRA_COPY_PRICE_CENTS,
      vatRateBp: BOOK_VAT_BP,
    });
  }
  return lines;
}

export const totalCents = (lines: PricedLine[]) =>
  lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** VDF-XXXX-XXXX from 40 random bits (Crockford base32: no I, L, O, U). */
export function giftCardCode(random: Uint8Array): string {
  if (random.length < 5) throw new Error('giftCardCode needs 5 random bytes');
  let bits = 0n;
  for (const b of random.slice(0, 5)) bits = (bits << 8n) | BigInt(b);
  let out = '';
  for (let i = 0; i < 8; i++) {
    out = CROCKFORD[Number(bits & 31n)] + out;
    bits >>= 5n;
  }
  return `VDF-${out.slice(0, 4)}-${out.slice(4)}`;
}
