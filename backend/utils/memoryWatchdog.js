import memoryCache from './cache.js';
import { logger } from './logger.js';

let underMemoryPressure = false;
let watchdogTimer = null;
let hardLimitTriggered = false;

export const getMemoryLimitsMb = () => ({
  softLimitMb: Math.max(128, Number(process.env.MEM_SOFT_LIMIT_MB || 400)),
  hardLimitMb: Math.max(200, Number(process.env.MEM_HARD_LIMIT_MB || 460)),
});

export const isMemoryPressureActive = () => underMemoryPressure;

export const checkMemoryOnce = (onHardLimit) => {
  const rssMb = process.memoryUsage().rss / (1024 * 1024);
  const { softLimitMb, hardLimitMb } = getMemoryLimitsMb();

  if (rssMb > softLimitMb) {
    if (!underMemoryPressure) {
      logger.warn({ rssMb: Math.round(rssMb), softLimitMb }, 'memory_soft_limit_exceeded_flushing_caches');
    }
    underMemoryPressure = true;
    memoryCache.flushVolatile();
  } else if (underMemoryPressure && rssMb < softLimitMb - 25) {
    underMemoryPressure = false;
  }

  if (rssMb > hardLimitMb && !hardLimitTriggered) {
    hardLimitTriggered = true;
    logger.error({ rssMb: Math.round(rssMb), hardLimitMb }, 'memory_hard_limit_exceeded_restarting');
    if (typeof onHardLimit === 'function') {
      onHardLimit('MEMORY_HARD_LIMIT');
    }
  }

  return { rssMb, underMemoryPressure, hardLimitTriggered };
};

export const startMemoryWatchdog = (onHardLimit) => {
  if (watchdogTimer) return watchdogTimer;
  watchdogTimer = setInterval(() => {
    checkMemoryOnce(onHardLimit);
  }, 10_000);
  watchdogTimer.unref();
  return watchdogTimer;
};

export const stopMemoryWatchdog = () => {
  if (watchdogTimer) {
    clearInterval(watchdogTimer);
    watchdogTimer = null;
  }
};
