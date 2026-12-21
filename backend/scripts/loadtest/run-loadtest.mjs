import fs from 'fs';
import path from 'path';
import { performance } from 'perf_hooks';
import autocannon from 'autocannon';

const BASE_URL = (process.env.BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const ORIGIN = process.env.ORIGIN || 'http://localhost:5173';
const METRICS_KEY = process.env.METRICS_KEY || '';
const SOAK_IDLE_MS = Number(process.env.SOAK_IDLE_MS ?? 600000); // 10 min default per Task 0
const SKIP_SOAK = process.env.SKIP_SOAK === 'true';

const seedPath = path.resolve(process.cwd(), 'scripts/loadtest/.seed.json');
if (!fs.existsSync(seedPath)) {
  console.error('Missing scripts/loadtest/.seed.json. Run `npm run loadtest:seed` first.');
  process.exit(1);
}
const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));

const percentile = (sorted, p) => {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[idx] * 10) / 10;
};

const summarizeLatencies = (latenciesMs, total, errors, statusCounts = {}) => {
  const sorted = [...latenciesMs].sort((a, b) => a - b);
  return {
    total,
    errors,
    errorRatePct: total > 0 ? Math.round((errors / total) * 1000) / 10 : 0,
    p50Ms: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    p99Ms: percentile(sorted, 99),
    statusCounts,
  };
};

const bumpStatus = (counts, status) => {
  const key = String(status || 'network_err');
  counts[key] = (counts[key] || 0) + 1;
};

class MetricsPoller {
  constructor() {
    this.peakRssMb = 0;
    this.maxElP99Ms = 0;
    this.maxElMaxMs = 0;
    this.processDied = false;
    this.consecutiveFailures = 0;
    this.initialRestarts = null;
    this.timer = null;
  }

  async sample() {
    if (!METRICS_KEY) return;
    try {
      const res = await fetch(`${BASE_URL}/api/internal/metrics`, {
        headers: { 'x-metrics-key': METRICS_KEY },
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return;
      const m = await res.json();
      this.consecutiveFailures = 0;
      if (this.initialRestarts === null) {
        this.initialRestarts = m.restarts;
      } else if (m.restarts > this.initialRestarts) {
        this.processDied = true;
      }
      if (m.rssMb > this.peakRssMb) this.peakRssMb = m.rssMb;
      if (m.eventLoopDelayMs?.p99 > this.maxElP99Ms) this.maxElP99Ms = m.eventLoopDelayMs.p99;
      if (m.eventLoopDelayMs?.max > this.maxElMaxMs) this.maxElMaxMs = m.eventLoopDelayMs.max;
    } catch {
      this.consecutiveFailures += 1;
      if (this.consecutiveFailures >= 3) {
        this.processDied = true;
      }
    }
  }

  start() {
    this.timer = setInterval(() => this.sample(), 1000);
  }

  async stop() {
    if (this.timer) clearInterval(this.timer);
    await this.sample();
    return {
      peakRssMb: this.peakRssMb,
      maxEventLoopP99Ms: this.maxElP99Ms,
      maxEventLoopMaxMs: this.maxElMaxMs,
      processDied: this.processDied,
    };
  }
}

const createSessionClient = () => {
  let cookieHeader = '';
  let csrfToken = '';

  const mergeCookies = (res) => {
    const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    const map = new Map();
    cookieHeader
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((kv) => {
        const eq = kv.indexOf('=');
        if (eq > 0) map.set(kv.slice(0, eq), kv.slice(eq + 1));
      });
    raw.forEach((line) => {
      const part = line.split(';')[0].trim();
      const eq = part.indexOf('=');
      if (eq > 0) map.set(part.slice(0, eq), part.slice(eq + 1));
    });
    cookieHeader = Array.from(map.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  };

  const request = async (method, urlPath, bodyObj = null, extraHeaders = {}) => {
    const headers = { Origin: ORIGIN, ...extraHeaders };
    if (cookieHeader) headers.Cookie = cookieHeader;
    if (method !== 'GET' && method !== 'HEAD') {
      headers['Content-Type'] = 'application/json';
      if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
    }
    const res = await fetch(`${BASE_URL}${urlPath}`, {
      method,
      headers,
      body: bodyObj ? JSON.stringify(bodyObj) : undefined,
    });
    mergeCookies(res);
    let data = null;
    try {
      data = await res.json();
      if (data?.csrfToken) csrfToken = data.csrfToken;
    } catch {
      // ignore non-JSON
    }
    return { status: res.status, data, cookieHeader };
  };

  return { request, getCookieHeader: () => cookieHeader };
};

const loginStudent = async (idx) => {
  const client = createSessionClient();
  await client.request('GET', '/api/auth/csrf');
  const cardNo = `${seed.studentPrefix}${String(idx).padStart(3, '0')}`;
  const t0 = performance.now();
  const res = await client.request('POST', '/api/student/login', {
    cardNo,
    rollNo: cardNo,
    mobileNo: seed.studentMobile,
    password: seed.studentPassword,
  });
  return { client, status: res.status, ms: performance.now() - t0 };
};

const runScenarioA = async () => {
  const latencies = [];
  const statusCounts = {};
  let errors = 0;
  const sessions = [];
  const gapMs = 600; // 100 logins ramped across ~60s

  const jobs = Array.from({ length: seed.studentCount }, (_, i) =>
    new Promise((resolve) => {
      setTimeout(async () => {
        try {
          const r = await loginStudent(i + 1);
          latencies.push(r.ms);
          bumpStatus(statusCounts, r.status);
          if (r.status !== 200) errors += 1;
          else sessions.push({ idx: i + 1, client: r.client });
        } catch {
          bumpStatus(statusCounts, 'network_err');
          errors += 1;
        }
        resolve();
      }, i * gapMs);
    })
  );
  await Promise.all(jobs);
  return { summary: summarizeLatencies(latencies, seed.studentCount, errors, statusCounts), sessions };
};

const runScenarioB = async (sessions) => {
  const latencies = [];
  const statusCounts = {};
  let errors = 0;
  const total = sessions.length * 2;
  const gapMs = Math.max(10, Math.floor(10000 / Math.max(1, sessions.length)));

  await Promise.all(
    sessions.map(
      (s, i) =>
        new Promise((resolve) => {
          setTimeout(async () => {
            try {
              const t1 = performance.now();
              const r1 = await s.client.request('GET', '/api/quiz/all');
              latencies.push(performance.now() - t1);
              bumpStatus(statusCounts, r1.status);
              if (r1.status !== 200) errors += 1;

              const t2 = performance.now();
              const r2 = await s.client.request('GET', `/api/quiz/${seed.quizId}`);
              latencies.push(performance.now() - t2);
              bumpStatus(statusCounts, r2.status);
              if (r2.status !== 200) errors += 1;
            } catch {
              bumpStatus(statusCounts, 'network_err');
              errors += 1;
            }
            resolve();
          }, i * gapMs);
        })
    )
  );
  return summarizeLatencies(latencies, total, errors, statusCounts);
};

const runScenarioC = async (sessions) => {
  const latencies = [];
  const statusCounts = {};
  let errors = 0;
  const answers = seed.questionIds.map((qId) => ({ questionId: qId, answerGiven: 'Option A' }));

  const submitTasks = [
    ...sessions.map((s) => ({ client: s.client, expectDupe: false })),
    ...sessions.slice(0, 10).map((s) => ({ client: s.client, expectDupe: true })),
    ...sessions.slice(0, 5).map((s) => ({ client: s.client, expectDupe: true })),
  ];
  const gapMs = Math.max(10, Math.floor(30000 / Math.max(1, submitTasks.length)));

  await Promise.all(
    submitTasks.map(
      (task, i) =>
        new Promise((resolve) => {
          setTimeout(async () => {
            try {
              if (!task.expectDupe) {
                await task.client.request('POST', `/api/quiz/${seed.quizId}/start`, {});
              }
              const t0 = performance.now();
              const res = await task.client.request('POST', `/api/quiz/${seed.quizId}/submit`, { answers });
              latencies.push(performance.now() - t0);
              bumpStatus(statusCounts, res.status);
              const okStatuses = task.expectDupe ? [200, 201, 409] : [200, 201];
              if (!okStatuses.includes(res.status)) errors += 1;
            } catch {
              bumpStatus(statusCounts, 'network_err');
              errors += 1;
            }
            resolve();
          }, i * gapMs);
        })
    )
  );
  return summarizeLatencies(latencies, submitTasks.length, errors, statusCounts);
};

const runScenarioD = async (sessions) => {
  const activeSessions = sessions.length > 0 ? sessions : [];
  if (activeSessions.length === 0) {
    return {
      total: 0,
      errors: 0,
      errorRatePct: 0,
      p50Ms: 0,
      p95Ms: 0,
      p99Ms: 0,
      note: 'Skipped: 0 active authenticated sessions from Scenario A',
    };
  }

  // Distribute requests across authenticated student sessions to simulate class traffic
  const requests = activeSessions.map((s) => ({
    method: 'GET',
    path: `/api/submissions/leaderboard/${seed.quizId}`,
    headers: {
      Origin: ORIGIN,
      Cookie: s.client.getCookieHeader(),
    },
  }));

  const result = await autocannon({
    url: BASE_URL,
    duration: 120,
    overallRate: 20,
    connections: 20,
    requests,
  });
  return {
    total: result.requests.total,
    errors: result.errors + result.non2xx,
    errorRatePct: result.requests.total > 0 ? Math.round(((result.errors + result.non2xx) / result.requests.total) * 1000) / 10 : 0,
    p50Ms: result.latency.p50,
    p95Ms: result.latency.p97_5 || result.latency.p99,
    p99Ms: result.latency.p99,
    statusCodeStats: result.statusCodeStats,
  };
};

const main = async () => {
  const poller = new MetricsPoller();
  poller.start();

  console.log(`Running Load Test A-D against ${BASE_URL}...`);
  const resA = await runScenarioA();
  const resB = await runScenarioB(resA.sessions);
  const resC = await runScenarioC(resA.sessions);
  const resD = await runScenarioD(resA.sessions);

  let resEA = null;
  if (!SKIP_SOAK) {
    console.log(`Scenario E soak idle for ${Math.round(SOAK_IDLE_MS / 1000)}s...`);
    await new Promise((r) => setTimeout(r, SOAK_IDLE_MS));
    resEA = await runScenarioA();
  }

  const sysMetrics = await poller.stop();
  const report = {
    A_login: resA.summary,
    B_quiz_fetch: resB,
    C_submit_burst: resC,
    D_leaderboard_20rps: resD,
    E_soak_repeat_login: resEA?.summary || 'skipped',
    system: sysMetrics,
  };
  console.log(JSON.stringify(report, null, 2));
};

main().catch((err) => {
  console.error('Load test runner failed:', err);
  process.exit(1);
});
