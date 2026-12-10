import axios from 'axios';

const PRODUCTION_API_URL = 'https://mediqueue-backend-wnjg.onrender.com/api';
const DEVELOPMENT_API_URL = 'http://localhost:5000/api';

const normalizeApiBaseUrl = (rawUrl) => {
  const cleaned = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('http') && !cleaned.endsWith('/api')) {
    return `${cleaned}/api`;
  }
  return cleaned;
};

const resolveBaseUrl = () => {
  const envUrl = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);

  if (import.meta.env.PROD) {
    if (!envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1')) {
      return PRODUCTION_API_URL;
    }
    return envUrl;
  }

  return envUrl || DEVELOPMENT_API_URL;
};

export const API_BASE_URL = resolveBaseUrl();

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

export default api;
