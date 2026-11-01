import axios from 'axios';
import clientCache from './clientCache';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to add JWT authorization token to every outgoing request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Auto-invalidate client cache on mutation requests (POST, PUT, DELETE, PATCH)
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
  (error) => Promise.reject(error)
);

export default api;
