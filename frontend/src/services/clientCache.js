/**
 * Client-Side In-Memory Cache with Stale-While-Revalidate and Mutation Invalidation
 * Ensures 0ms instant page loads across SPA navigations
 */

class ClientCache {
  constructor() {
    this.store = new Map();
    this.listeners = new Set();
  }

  has(key) {
    const entry = this.store.get(key);
    if (!entry) return false;
    // Expire after 5 minutes if not accessed
    if (Date.now() - entry.timestamp > 5 * 60 * 1000) {
      this.store.delete(key);
      return false;
    }
    return true;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > 5 * 60 * 1000) {
      this.store.delete(key);
      return null;
    }
    return entry.data;
  }

  set(key, data) {
    this.store.set(key, {
      data,
      timestamp: Date.now(),
    });
  }

  delete(key) {
    this.store.delete(key);
  }

  invalidate(pattern) {
    if (!pattern) {
      this.store.clear();
      return;
    }
    for (const key of this.store.keys()) {
      if (key.includes(pattern)) {
        this.store.delete(key);
      }
    }
  }

  clear() {
    this.store.clear();
  }
}

export const clientCache = new ClientCache();

/**
 * Stale-While-Revalidate Helper
 * 1. Calls onUpdate immediately if cached data is present (0ms instant render)
 * 2. Fetches fresh data in background
 * 3. Updates state & cache when fresh data arrives
 */
export const fetchWithCache = async (key, fetcher, onUpdate) => {
  const cached = clientCache.get(key);
  if (cached !== null && cached !== undefined && onUpdate) {
    onUpdate(cached, true); // isFromCache = true
  }

  try {
    const res = await fetcher();
    const freshData = res?.data !== undefined ? res.data : res;
    clientCache.set(key, freshData);
    if (onUpdate) {
      onUpdate(freshData, false); // isFromCache = false
    }
    return freshData;
  } catch (err) {
    if (cached !== null && cached !== undefined) {
      return cached;
    }
    throw err;
  }
};

export default clientCache;
