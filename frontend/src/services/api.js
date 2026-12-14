import axios from 'axios';
import clientCache from './clientCache';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Send and receive HttpOnly auth cookies automatically
  headers: {
    'Content-Type': 'application/json',
  },
});

// Auto-invalidate client cache on mutation requests & handle 401 session expiry
api.interceptors.response.use(
  (response) => {
    const method = response.config?.method?.toLowerCase();
    const url = response.config?.url || '';

    if (['post', 'put', 'delete', 'patch'].includes(method)) {
      if (url.includes('/quiz')) {
        clientCache.invalidate('/quiz');
        clientCache.invalidate('/teacher/dashboard-stats');
        clientCache.invalidate('/student/submissions');
      }
      if (url.includes('/submit') || url.includes('/retake')) {
        clientCache.invalidate('/quiz');
        clientCache.invalidate('/submissions');
        clientCache.invalidate('/student/submissions');
        clientCache.invalidate('/teacher/dashboard-stats');
        clientCache.invalidate('/teacher/students');
      }
      if (url.includes('/video')) {
        clientCache.invalidate('/video');
        clientCache.invalidate('/teacher/dashboard-stats');
      }
      if (url.includes('/achiever')) {
        clientCache.invalidate('/achiever');
      }
      if (url.includes('/profile') || url.includes('/student')) {
        clientCache.invalidate('/profile');
        clientCache.invalidate('/teacher/students');
        clientCache.invalidate('/teacher/dashboard-stats');
      }
    }
    return response;
  },
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthProbe =
      url.includes('/login') ||
      url.includes('/register') ||
      url.includes('/auth/me') ||
      url.includes('/auth/logout');

    if (status === 401 && !isAuthProbe) {
      clientCache.clear();
      window.dispatchEvent(new Event('auth:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default api;
