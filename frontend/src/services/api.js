import axios from 'axios';
import { API_BASE_URL } from '../config/env';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('mediqueue_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for network diagnostics and session expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response) {
      console.error(
        `[API Connection Error] Unable to reach ${API_BASE_URL}${error.config?.url || ''}:`,
        error.message
      );
    } else if (error.response.status === 401) {
      const requestUrl = error.config?.url || '';
      if (!requestUrl.includes('/auth/login') && !requestUrl.includes('/auth/register')) {
        localStorage.removeItem('mediqueue_token');
        localStorage.removeItem('mediqueue_user');
        window.dispatchEvent(new Event('mediqueue:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export { API_BASE_URL };
export default api;
