import { AsyncLocalStorage } from 'node:async_hooks';

/** Per-request (or per-job) context: correlation id copied into outbox events and jobs. */
export interface RequestContext {
  correlationId?: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const requestContext = {
  run<T>(ctx: RequestContext, fn: () => T): T {
    return storage.run(ctx, fn);
  },
  get(): RequestContext {
    return storage.getStore() ?? {};
  },
};
