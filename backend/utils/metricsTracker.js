import { monitorEventLoopDelay } from 'perf_hooks';
import mongoose from 'mongoose';
import memoryCache from './cache.js';

const EL_WINDOW_MS = 5000;
const elMonitor = monitorEventLoopDelay({ resolution: 20 });
elMonitor.enable();

let elWindowStartedAt = Date.now();
let lastElSnapshot = { mean: 0, p99: 0, max: 0 };

let inFlightRequests = 0;
let bcryptQueueLength = 0;
let processStartCount = Number(process.env.PROCESS_START_COUNT || 0) + 1;

export const trackInFlightMiddleware = (_req, res, next) => {
  inFlightRequests += 1;
  let decremented = false;
  const decrement = () => {
    if (!decremented) {
      decremented = true;
      inFlightRequests = Math.max(0, inFlightRequests - 1);
    }
  };
  res.on('finish', decrement);
  res.on('close', decrement);
  next();
};

export const getInFlightCount = () => inFlightRequests;

const readCurrentElStats = () => ({
  mean: Math.round((elMonitor.mean / 1e6) * 100) / 100,
  p99: Math.round((elMonitor.percentile(99) / 1e6) * 100) / 100,
  max: Math.round((elMonitor.max / 1e6) * 100) / 100,
});

export const getEventLoopLagStats = () => {
  const now = Date.now();
  const sampleCount = Number(elMonitor.count || 0);

  // Maintain a rolling ~5s event-loop lag window lazily without adding an idle background timer
  if (now - elWindowStartedAt >= EL_WINDOW_MS && sampleCount > 0) {
    lastElSnapshot = readCurrentElStats();
    elMonitor.reset();
    elWindowStartedAt = now;
    return lastElSnapshot;
  }

  if (sampleCount < 10) {
    return lastElSnapshot;
  }
  return readCurrentElStats();
};

export const resetEventLoopMonitor = () => {
  elMonitor.reset();
  elWindowStartedAt = Date.now();
  lastElSnapshot = { mean: 0, p99: 0, max: 0 };
};

export const setBcryptQueueLength = (len) => {
  bcryptQueueLength = Math.max(0, Number(len) || 0);
};

export const getProcessStartCount = () => processStartCount;

const getMongoosePoolStats = () => {
  const conn = mongoose.connection;
  const client = typeof conn?.getClient === 'function' ? conn.getClient() : null;
  const poolSize =
    client?.topology?.s?.servers instanceof Map
      ? Array.from(client.topology.s.servers.values()).reduce(
          (acc, srv) => acc + (srv?.s?.pool?.totalConnectionCount || 0),
          0
        )
      : null;

  return {
    readyState: conn?.readyState ?? 0,
    host: conn?.host || null,
    totalConnections: poolSize,
  };
};

export const collectRuntimeMetrics = () => {
  const mem = process.memoryUsage();
  const cacheStats = memoryCache.stats();

  return {
    rss: mem.rss,
    heapUsed: mem.heapUsed,
    external: mem.external,
    arrayBuffers: mem.arrayBuffers,
    rssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
    heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
    eventLoopDelayMs: getEventLoopLagStats(),
    inFlightRequests,
    cache: {
      entries: (cacheStats.generalSize || 0) + (cacheStats.mediaSize || 0),
      generalEntries: cacheStats.generalSize || 0,
      mediaEntries: cacheStats.mediaSize || 0,
      estimatedBytes: cacheStats.mediaBytes || 0,
    },
    bcryptQueueLength,
    mongoosePool: getMongoosePoolStats(),
    uptimeSeconds: Math.round(process.uptime()),
    restarts: processStartCount,
  };
};
