import { setBcryptQueueLength } from './metricsTracker.js';
import { getCurrentRequestContext } from './requestContext.js';

const createCancelledError = () => {
  const err = new Error('Request cancelled before password verification');
  err.statusCode = 503;
  err.retryAfter = 3;
  return err;
};

/**
 * Lightweight bounded async semaphore for CPU-bound libuv work (e.g., bcrypt).
 * Prevents unbounded queue growth, evicts timed-out/aborted waiters, and sheds excess concurrency with 503 Retry-After.
 */
export class AsyncSemaphore {
  constructor({ maxConcurrent = 2, maxQueue = 100 } = {}) {
    this.maxConcurrent = Math.max(1, Number(maxConcurrent) || 2);
    this.maxQueue = Math.max(1, Number(maxQueue) || 100);
    this.active = 0;
    this.queue = [];
  }

  _updateMetrics() {
    setBcryptQueueLength(this.queue.length);
  }

  _isAbortedContext(ctx) {
    if (!ctx) return false;
    if (ctx.aborted) return true;
    if (typeof ctx.deadlineAt === 'number' && Date.now() >= ctx.deadlineAt) {
      ctx.aborted = true;
      return true;
    }
    return false;
  }

  _purgeAbortedWaiters() {
    if (this.queue.length === 0) return;
    const kept = [];
    for (const waiter of this.queue) {
      if (this._isAbortedContext(waiter.ctx)) {
        waiter.reject(createCancelledError());
      } else {
        kept.push(waiter);
      }
    }
    if (kept.length !== this.queue.length) {
      this.queue = kept;
      this._updateMetrics();
    }
  }

  acquire() {
    const ctx = getCurrentRequestContext();
    if (this._isAbortedContext(ctx)) {
      return Promise.reject(createCancelledError());
    }

    if (this.active < this.maxConcurrent) {
      this.active += 1;
      return Promise.resolve();
    }

    this._purgeAbortedWaiters();

    if (this.queue.length >= this.maxQueue) {
      const err = new Error('Server busy, please try again in a few seconds');
      err.statusCode = 503;
      err.retryAfter = 5;
      return Promise.reject(err);
    }

    return new Promise((resolve, reject) => {
      this.queue.push({ resolve, reject, ctx });
      this._updateMetrics();
    });
  }

  release() {
    while (this.queue.length > 0) {
      const nextWaiter = this.queue.shift();
      this._updateMetrics();
      if (this._isAbortedContext(nextWaiter.ctx)) {
        nextWaiter.reject(createCancelledError());
        continue;
      }
      nextWaiter.resolve();
      return;
    }
    this.active = Math.max(0, this.active - 1);
  }

  async run(fn) {
    await this.acquire();
    try {
      const ctx = getCurrentRequestContext();
      if (this._isAbortedContext(ctx)) {
        throw createCancelledError();
      }
      return await fn();
    } finally {
      this.release();
    }
  }

  stats() {
    return {
      active: this.active,
      queued: this.queue.length,
      maxConcurrent: this.maxConcurrent,
      maxQueue: this.maxQueue,
    };
  }
}

export const hashSemaphore = new AsyncSemaphore({
  // Default concurrency=1 on 0.1 vCPU so native bcrypt libuv threads do not starve Node's event loop,
  // and bounded queue (20) fails fast with 503 Retry-After instead of timing out sockets at 25-30s.
  maxConcurrent: Number(process.env.HASH_CONCURRENCY || 1),
  maxQueue: Number(process.env.HASH_QUEUE_MAX || 20),
});
