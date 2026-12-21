import { PRIORITY, getRoutePriority } from '../config/routePriority.js';
import { getInFlightCount, getEventLoopLagStats } from '../utils/metricsTracker.js';
import { isMemoryPressureActive } from '../utils/memoryWatchdog.js';

export const createLoadShedMiddleware = () => (req, res, next) => {
  const priority = getRoutePriority(req);
  if (priority === PRIORITY.CRITICAL) {
    return next();
  }

  const maxInFlight = Math.max(1, Number(process.env.MAX_INFLIGHT || 60));
  const maxLagP99Ms = Math.max(50, Number(process.env.EL_SHED_P99_MS || 250));
  const inFlight = getInFlightCount();

  // Hard concurrency ceiling for non-critical traffic
  if (inFlight > maxInFlight) {
    res.setHeader('Retry-After', '3');
    return res.status(503).json({
      message: 'Server busy handling exam traffic. Please try again in a few seconds.',
    });
  }

  // Probabilistic 50% shedding on LOW-priority routes when event loop stalls or RAM pressure is active
  if (priority === PRIORITY.LOW) {
    const lag = getEventLoopLagStats();
    const memoryHigh = isMemoryPressureActive();
    if (memoryHigh || lag.p99 > maxLagP99Ms) {
      if (Math.random() < 0.5) {
        res.setHeader('Retry-After', '3');
        return res.status(503).json({
          message: 'Server is prioritizing active exams right now. Please retry shortly.',
        });
      }
    }
  }

  return next();
};
