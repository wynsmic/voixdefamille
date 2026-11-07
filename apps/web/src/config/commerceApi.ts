import axios from 'axios';
import { API_BASE } from './api';

/** Public commerce endpoints (no sign-in needed to offer a gift). */
const http = axios.create({ baseURL: API_BASE });

export interface Catalogue {
  checkoutOpen: boolean;
  book: { priceCents: number; founders: boolean; foundersSeatsLeft: number };
  extraCopyCents: number;
}

export interface GiftCheckoutInput {
  buyerEmail: string;
  buyerName?: string;
  recipientName: string;
  senderName?: string;
  message?: string;
  sendToEmail?: string;
  /** ISO 8601 with offset. */
  sendAt?: string;
  extraCopies: number;
  attribution?: Record<string, string>;
}

export interface PrintableGiftCard {
  code: string;
  recipientName: string;
  senderName: string | null;
  message: string | null;
  expiresAt: string;
  status: 'ISSUED' | 'REDEEMED';
}

export const getCatalogue = () => http.get<Catalogue>('/catalogue').then((r) => r.data);

export const startGiftCheckout = (input: GiftCheckoutInput, idempotencyKey: string) =>
  http
    .post<{ orderId: string; checkoutUrl: string }>('/checkout/gift', input, {
      headers: { 'Idempotency-Key': idempotencyKey },
    })
    .then((r) => r.data);

export const getOrderStatus = (orderId: string, sessionId: string) =>
  http
    .get<{ status: string; printToken: string | null }>(`/orders/${orderId}/status`, {
      params: { session_id: sessionId },
    })
    .then((r) => r.data);

export const getGiftCard = (printToken: string) =>
  http.get<PrintableGiftCard>(`/gift-cards/${printToken}`).then((r) => r.data);

/** utm_* from the landing URL and the referrer: cost per channel without a tracking pixel. */
export function readAttribution(
  search: string,
  referrer: string,
): Record<string, string> | undefined {
  const params = new URLSearchParams(search);
  const out: Record<string, string> = {};
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    const value = params.get(key);
    if (value) out[key] = value.slice(0, 200);
  }
  if (referrer) out.referrer = referrer.slice(0, 200);
  return Object.keys(out).length > 0 ? out : undefined;
}

export const euros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
