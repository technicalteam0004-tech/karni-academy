import { AsyncLocalStorage } from 'node:async_hooks';

export const requestContextStore = new AsyncLocalStorage();

export const getCurrentRequestContext = () => requestContextStore.getStore() || null;

export const runWithRequestContext = (ctx, fn) => requestContextStore.run(ctx, fn);
