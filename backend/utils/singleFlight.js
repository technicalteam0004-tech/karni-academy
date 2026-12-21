const inFlightPromises = new Map();

/**
 * Request coalescing (Single-Flight): ensures N concurrent requests for the same
 * cache key share one DB execution instead of causing a thundering herd.
 */
export const singleFlight = (key, fn) => {
  if (inFlightPromises.has(key)) {
    return inFlightPromises.get(key);
  }
  const promise = Promise.resolve()
    .then(fn)
    .finally(() => {
      inFlightPromises.delete(key);
    });
  inFlightPromises.set(key, promise);
  return promise;
};

/**
 * Stale-While-Revalidate helper backed by bounded MemoryCache + singleFlight.
 * Serves cached entries immediately; if past `freshTtlSeconds` (within `staleGraceSeconds`),
 * triggers one background single-flight refresh while immediately returning the stale copy.
 */
export const staleWhileRevalidate = async (
  cache,
  key,
  freshTtlSeconds,
  staleGraceSeconds,
  fetcher
) => {
  const cached = cache.get(key);
  const now = Date.now();

  if (cached && typeof cached === 'object' && 'value' in cached && 'freshUntil' in cached) {
    if (now < cached.freshUntil) {
      return cached.value;
    }
    // Serve stale value immediately and refresh asynchronously via single-flight
    singleFlight(`swr:${key}`, async () => {
      const freshValue = await fetcher();
      cache.set(
        key,
        { value: freshValue, freshUntil: Date.now() + freshTtlSeconds * 1000 },
        freshTtlSeconds + staleGraceSeconds
      );
      return freshValue;
    }).catch(() => {
      // Background refresh failure preserves existing stale value until expiry
    });
    return cached.value;
  }

  return singleFlight(`swr:${key}`, async () => {
    const freshValue = await fetcher();
    cache.set(
      key,
      { value: freshValue, freshUntil: Date.now() + freshTtlSeconds * 1000 },
      freshTtlSeconds + staleGraceSeconds
    );
    return freshValue;
  });
};
