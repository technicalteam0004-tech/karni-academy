/**
 * Route shedding priority definitions for 0.1 vCPU / 512 MB Render Free resilience.
 * CRITICAL routes are NEVER shed (exam submission, exam start, logout, health checks).
 * LOW routes are shed probabilistically (50%) first under event-loop lag or memory pressure.
 */

export const PRIORITY = {
  CRITICAL: 'critical',
  NORMAL: 'normal',
  LOW: 'low',
};

const CRITICAL_PATTERNS = [
  /^\/healthz$/,
  /^\/readyz$/,
  /^\/$/,
  /^\/api\/internal\/metrics$/,
  /^\/api\/quiz\/[^/]+\/submit$/,
  /^\/api\/quiz\/[^/]+\/start$/,
  /^\/api\/auth\/logout$/,
  /^\/api\/auth\/refresh$/,
  /^\/api\/auth\/csrf$/,
];

const LOW_PRIORITY_PATTERNS = [
  /^\/api\/submissions\/leaderboard/,
  /^\/api\/achievers/,
  /^\/api\/video/,
  /^\/api\/teacher\/students/,
  /^\/api\/teacher\/dashboard-stats/,
  /^\/api\/media/,
];

export const getRoutePriority = (req) => {
  const path = (req.originalUrl || req.url || req.path || '/').split('?')[0];

  if (CRITICAL_PATTERNS.some((re) => re.test(path))) {
    return PRIORITY.CRITICAL;
  }
  if (LOW_PRIORITY_PATTERNS.some((re) => re.test(path))) {
    return PRIORITY.LOW;
  }
  return PRIORITY.NORMAL;
};
