import { validateEnv } from '../../../config/env';
import { ConflictError } from '../../../shared/domain/errors';
import { totalCents } from '../domain/catalogue';
import type {
  ExistingCheckout,
  NewGiftOrder,
  OrderRepository,
  PaymentGateway,
  PriceFor,
} from '../domain/checkout';
import { CheckoutService } from './checkout.service';

class InMemoryOrders implements OrderRepository {
  created: (NewGiftOrder & { totalCents: number; status: string })[] = [];
  holding = 0;
  async countPaidBookOrders() {
    return this.holding;
  }
  async countBookOrdersHoldingSeat() {
    return this.holding;
  }
  async countRecentOrders() {
    return 0;
  }
  async findByIdempotencyKey(): Promise<ExistingCheckout | null> {
    return null;
  }
  async createGiftOrder(o: NewGiftOrder, priceFor: PriceFor) {
    const lines = priceFor(this.holding);
    const total = totalCents(lines);
    this.created.push({ ...o, totalCents: total, status: 'PENDING' });
    return { orderId: `o${this.created.length}`, lines, totalCents: total };
  }
  async setProviderSession() {}
  markPaid = () => Promise.resolve(null);
  expirePending = () => Promise.resolve();
  recordRefund = () => Promise.resolve(null);
  findPaidOrder = () => Promise.resolve(null);
  checkoutStatus = () => Promise.resolve(null);
  findGiftCardByPrintToken = () => Promise.resolve(null);
  claimDueGiftCards = () => Promise.resolve([]);
  markGiftCardSent = () => Promise.resolve();
  retryGiftCardLater = () => Promise.resolve(1);
  async cancel(orderId: string) {
    this.created[Number(orderId.slice(1)) - 1].status = 'CANCELLED';
  }
}

const gateway: PaymentGateway = {
  provider: 'fake',
  createCheckout: async ({ orderId }) => ({ sessionId: `s_${orderId}`, url: 'https://pay.test' }),
  parseWebhook: () => {
    throw new Error('not used');
  },
};

const env = (open: boolean) =>
  validateEnv({
    POSTGRES_URL: 'postgresql://u:p@localhost:5432/db',
    CHECKOUT_ENABLED: String(open),
  });

describe('CheckoutService', () => {
  it('refuses orders while sales are closed', async () => {
    const service = new CheckoutService(env(false), new InMemoryOrders(), gateway);
    await expect(
      service.startGiftCheckout({ buyerEmail: 'a@b.test', recipientName: 'M' }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect((await service.catalogue()).checkoutOpen).toBe(false);
  });

  it('charges the full price once the founders seats are held', async () => {
    const orders = new InMemoryOrders();
    orders.holding = 20;
    const service = new CheckoutService(env(true), orders, gateway);
    await service.startGiftCheckout({ buyerEmail: 'a@b.test', recipientName: 'M' });
    expect(orders.created[0].totalCents).toBe(34900);
  });

  it('cancels the order when the payment provider fails', async () => {
    const orders = new InMemoryOrders();
    const failing: PaymentGateway = {
      provider: 'fake',
      createCheckout: () => Promise.reject(new Error('provider down')),
      parseWebhook: gateway.parseWebhook,
    };
    const service = new CheckoutService(env(true), orders, failing);
    await expect(
      service.startGiftCheckout({ buyerEmail: 'a@b.test', recipientName: 'M' }),
    ).rejects.toThrow('provider down');
    expect(orders.created[0].status).toBe('CANCELLED');
  });
});
