import axios from 'axios';
import clientCache from './clientCache';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

let memoryCsrfToken = null;
let csrfFetchPromise = null;
let refreshPromise = null;
const inFlightGets = new Map();

let firstRequestSettled = false;
let wakingBannerVisible = false;

const emitWakingState = (isWaking) => {
  if (typeof window === 'undefined' || wakingBannerVisible === isWaking) return;
  wakingBannerVisible = isWaking;
  window.dispatchEvent(new CustomEvent('server:waking-up', { detail: isWaking }));
};

export const warmUpServer = () => {
  if (typeof fetch === 'undefined') return;
  fetch(`${API_ORIGIN}/healthz`, { mode: 'cors', keepalive: true })
    .then((res) => {
      if (res.ok) {
        firstRequestSettled = true;
        emitWakingState(false);
      }
    })
    .catch(() => {
      // Silent best-effort warm-up ping
    });
};

const readCookieValue = (name) => {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx > -1) {
      const k = part.slice(0, eqIdx).trim();
      if (k === name) {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      }
    }
  }
  return null;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const ensureCsrfToken = async (forceRefresh = false) => {
  if (!forceRefresh) {
    const fromCookie = readCookieValue('karni_csrf');
    if (fromCookie) {
      memoryCsrfToken = fromCookie;
      return fromCookie;
    }
    if (memoryCsrfToken) return memoryCsrfToken;
  } else {
    memoryCsrfToken = null;
  }

  if (!csrfFetchPromise) {
    csrfFetchPromise = axios
      .get(`${API_BASE_URL}/auth/csrf`, { withCredentials: true, timeout: 20000 })
      .then((res) => {
        memoryCsrfToken = res.data?.csrfToken || readCookieValue('karni_csrf') || null;
        return memoryCsrfToken;
      })
      .finally(() => {
        csrfFetchPromise = null;
      });
  }
  return csrfFetchPromise;
};

const refreshAccessToken = async () => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const csrfToken = await ensureCsrfToken();
      const res = await axios.post(
        `${API_BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 20000,
          headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
        }
      );
      if (res.data?.csrfToken) {
        memoryCsrfToken = res.data.csrfToken;
      }
      return res;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

const parseRetryAfterMs = (headers) => {
  const raw = headers?.['retry-after'];
  if (!raw) return null;
  const secs = Number(raw);
  if (Number.isFinite(secs) && secs >= 0) {
    return Math.min(15000, secs * 1000);
  }
  return null;
};

const isRetryableFailure = (error) => {
  if (!error) return false;
  if (!error.response) return true; // Network offline / waking connection reset
  if (error.code === 'ECONNABORTED') return true;
  const status = error.response.status;
  return status === 429 || status === 502 || status === 503 || status === 504;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let bypassHttpCacheUntil = 0;

// Attach X-CSRF-Token header & cold-start slow-request watcher
api.interceptors.request.use(
  async (config) => {
    const method = (config.method || 'get').toLowerCase();
    if (['post', 'put', 'patch', 'delete'].includes(method)) {
      const token = await ensureCsrfToken();
      if (token) {
        config.headers['X-CSRF-Token'] = token;
      }
    } else if (method === 'get' && Date.now() < bypassHttpCacheUntil) {
      config.headers['Cache-Control'] = 'no-cache';
      config.headers.Pragma = 'no-cache';
    }

    if (!firstRequestSettled && typeof window !== 'undefined') {
      config._coldStartTimer = setTimeout(() => {
        if (!firstRequestSettled) {
          emitWakingState(true);
        }
      }, 4000);
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    if (response.config?._coldStartTimer) {
      clearTimeout(response.config._coldStartTimer);
    }
    firstRequestSettled = true;
    emitWakingState(false);

    if (response.data?.csrfToken) {
      memoryCsrfToken = response.data.csrfToken;
    }

    const method = response.config?.method?.toLowerCase();
    const url = response.config?.url || '';

    if (['post', 'put', 'delete', 'patch'].includes(method)) {
      const isAuthLifecycle =
        url.includes('/login') || url.includes('/auth/refresh') || url.includes('/auth/csrf');
      if (!isAuthLifecycle) {
        bypassHttpCacheUntil = Date.now() + 20000;
      }

      if (url.includes('/quiz')) {
        clientCache.invalidate('teacher_dash_');
        clientCache.invalidate('student_dash_quizzes');
        clientCache.invalidate('student_quizzes');
        clientCache.invalidate('student_submissions');
      }
      if (url.includes('/submit') || url.includes('/retake')) {
        clientCache.invalidate('teacher_dash_');
        clientCache.invalidate('teacher_students');
        clientCache.invalidate('student_dash_quizzes');
        clientCache.invalidate('student_quizzes');
        clientCache.invalidate('student_submissions');
      }
      if (url.includes('/video')) {
        clientCache.invalidate('teacher_videos');
        clientCache.invalidate('teacher_dash_');
        clientCache.invalidate('student_dash_videos');
        clientCache.invalidate('student_videos');
      }
      if (url.includes('/achiever')) {
        clientCache.invalidate('achievers_list');
        clientCache.invalidate('teacher_dash_achievers');
        clientCache.invalidate('teacher_dash_stats');
      }
      if (url.includes('/profile') || url.includes('/student')) {
        clientCache.invalidate('teacher_students');
        clientCache.invalidate('teacher_dash_');
        clientCache.invalidate('achievers_list');
      }
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config || {};
    if (originalRequest._coldStartTimer) {
      clearTimeout(originalRequest._coldStartTimer);
    }
    if (error.response) {
      firstRequestSettled = true;
      emitWakingState(false);
    }

    if (error.response?.data?.csrfToken) {
      memoryCsrfToken = error.response.data.csrfToken;
    }

    const status = error.response?.status;
    const method = (originalRequest.method || 'get').toLowerCase();
    const url = originalRequest.url || '';

    // Retry policy:
    // - Idempotent GET/HEAD: up to 3 retries (1s/2s/4s + jitter)
    // - Quiz Submit POST (/quiz/:id/submit): up to 8 retries up to ~60s total (safe via Idempotency-Key)
    const isQuizSubmit = method === 'post' && /\/quiz\/[^/]+\/submit$/.test(url);
    const isSafeRead = method === 'get' || method === 'head';
    const maxRetries = isQuizSubmit ? 8 : isSafeRead ? 3 : 0;

    if (maxRetries > 0 && isRetryableFailure(error)) {
      const attempt = Number(originalRequest._retryCount || 0);
      if (attempt < maxRetries) {
        originalRequest._retryCount = attempt + 1;
        const headerWait = parseRetryAfterMs(error.response?.headers);
        const expWait = Math.min(10000, 1000 * 2 ** attempt);
        const jitter = Math.round(Math.random() * 400);
        await sleep(headerWait !== null ? headerWait : expWait + jitter);
        return api(originalRequest);
      }
    }

    // One-time recovery if the client holds a stale CSRF token in memory/cookie
    const errorMessage = String(error.response?.data?.message || '');
    if (
      status === 403 &&
      /invalid or missing csrf token/i.test(errorMessage) &&
      !url.includes('/auth/csrf') &&
      !originalRequest._csrfRetry
    ) {
      originalRequest._csrfRetry = true;
      try {
        const freshToken = await ensureCsrfToken(true);
        if (freshToken) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers['X-CSRF-Token'] = freshToken;
          return api(originalRequest);
        }
      } catch {
        // Fall through to reject with original error
      }
    }

    const skipRefresh =
      url.includes('/login') ||
      url.includes('/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout') ||
      url.includes('/auth/csrf');

    if (status === 401 && !skipRefresh && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        await refreshAccessToken();
        return api(originalRequest);
      } catch {
        clientCache.clear();
        window.dispatchEvent(new Event('auth:unauthorized'));
      }
    } else if (status === 401 && !skipRefresh) {
      clientCache.clear();
      window.dispatchEvent(new Event('auth:unauthorized'));
    }

    return Promise.reject(error);
  }
);

// Deduplicate simultaneous identical in-flight GET calls (same URL + query params)
const originalGet = api.get.bind(api);
api.get = (url, config = {}) => {
  const key = `${url}?${JSON.stringify(config?.params || {})}`;
  if (inFlightGets.has(key)) {
    return inFlightGets.get(key);
  }
  const reqPromise = originalGet(url, config).finally(() => {
    inFlightGets.delete(key);
  });
  inFlightGets.set(key, reqPromise);
  return reqPromise;
};

export default api;
