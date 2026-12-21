import { LRUCache } from 'lru-cache';

const MAX_SINGLE_MEDIA_CACHE_BYTES = 100 * 1024; // 100 KB cap per cached avatar

const estimateEntryBytes = (val) => {
  if (val === null || val === undefined) return 64;
  if (typeof val === 'string') return Math.max(64, Buffer.byteLength(val, 'utf8'));
  if (Buffer.isBuffer(val)) return Math.max(64, val.length);
  if (Buffer.isBuffer(val?.buffer)) return Math.max(256, val.buffer.length + 128);
  if (typeof val?.jsonString === 'string') return Math.max(128, Buffer.byteLength(val.jsonString, 'utf8') + 128);
  try {
    return Math.max(128, Buffer.byteLength(JSON.stringify(val), 'utf8'));
  } catch {
    return 1024;
  }
};

/**
 * Memory-bounded Multi-Bucket LRU Cache Layer (Render Free 512MB safe).
 * - authCache: <= 1 MB (small session/profile metadata)
 * - responseCache: <= 25 MB (JSON/pre-serialized hot payloads)
 * - mediaCache (`media:*`): <= 20 MB total, <= 100 KB per entry
 * - O(1) prefix invalidation via per-prefix version counters (never iterates all keys).
 * - ttlAutopurge: false + periodic 60s purge when non-empty to save CPU.
 */
class MemoryCache {
  constructor() {
    this.prefixVersions = new Map();

    this.authCache = new LRUCache({
      max: 500,
      maxSize: 1024 * 1024, // 1 MB
      sizeCalculation: estimateEntryBytes,
      ttl: 60 * 1000,
      ttlAutopurge: false,
    });

    this.responseCache = new LRUCache({
      max: 500,
      maxSize: 25 * 1024 * 1024, // 25 MB
      sizeCalculation: estimateEntryBytes,
      ttl: 60 * 1000,
      ttlAutopurge: false,
    });

    this.mediaCache = new LRUCache({
      max: 100,
      maxSize: 20 * 1024 * 1024, // 20 MB total, <= 100 KB per entry
      sizeCalculation: estimateEntryBytes,
      ttl: 300 * 1000,
      ttlAutopurge: false,
    });

    this._lastPurgeAt = Date.now();
  }

  _bucket(key) {
    if (typeof key === 'string' && key.startsWith('media:')) return this.mediaCache;
    if (typeof key === 'string' && key.startsWith('auth:')) return this.authCache;
    return this.responseCache;
  }

  _extractNamespace(key) {
    if (typeof key !== 'string') return '';
    const firstColon = key.indexOf(':');
    return firstColon === -1 ? '' : key.slice(0, firstColon + 1);
  }

  getPrefixVersion(prefix) {
    return this.prefixVersions.get(prefix) || 0;
  }

  _resolveKey(rawKey) {
    const ns = this._extractNamespace(rawKey);
    if (!ns) return rawKey;
    const ver = this.getPrefixVersion(ns);
    return `${ns}v${ver}:${rawKey.slice(ns.length)}`;
  }

  _maybePurgeExpired() {
    const now = Date.now();
    if (now - this._lastPurgeAt < 60 * 1000) return;
    this._lastPurgeAt = now;
    if (this.authCache.size > 0) this.authCache.purgeStale();
    if (this.responseCache.size > 0) this.responseCache.purgeStale();
    if (this.mediaCache.size > 0) this.mediaCache.purgeStale();
  }

  get(key) {
    this._maybePurgeExpired();
    return this._bucket(key).get(this._resolveKey(key)) ?? null;
  }

  set(key, value, ttlSeconds = 60) {
    this._maybePurgeExpired();
    const bucket = this._bucket(key);
    if (bucket === this.mediaCache) {
      const size = estimateEntryBytes(value);
      if (size > MAX_SINGLE_MEDIA_CACHE_BYTES) {
        return; // Do not cache avatars > 100 KB in RAM
      }
    }
    const ttl = Math.max(1, Number(ttlSeconds) || 60) * 1000;
    bucket.set(this._resolveKey(key), value, { ttl });
  }

  del(key) {
    this._bucket(key).delete(this._resolveKey(key));
  }

  /**
   * O(1) prefix invalidation via version counter bump (never loops over cache keys).
   */
  delByPrefix(prefix) {
    const ns = this._extractNamespace(prefix) || prefix;
    const nextVer = this.getPrefixVersion(ns) + 1;
    this.prefixVersions.set(ns, nextVer);
    return nextVer;
  }

  flushVolatile() {
    this.responseCache.clear();
    this.mediaCache.clear();
  }

  flush() {
    this.authCache.clear();
    this.responseCache.clear();
    this.mediaCache.clear();
    this.prefixVersions.clear();
  }

  stats() {
    const responseBytes = this.responseCache.calculatedSize || 0;
    const mediaBytes = this.mediaCache.calculatedSize || 0;
    const authBytes = this.authCache.calculatedSize || 0;
    return {
      generalSize: this.responseCache.size,
      authSize: this.authCache.size,
      mediaSize: this.mediaCache.size,
      responseBytes,
      mediaBytes,
      authBytes,
      estimatedTotalBytes: responseBytes + mediaBytes + authBytes,
    };
  }
}

const memoryCache = new MemoryCache();
export default memoryCache;
