const DEFAULT_PROD_BACKEND_URL = 'https://mediqueue-backend-wnjg.onrender.com';

const stripTrailingSlashes = (url) => (url || '').trim().replace(/\/+$/, '');

const isLocalUrl = (url) => url.includes('localhost') || url.includes('127.0.0.1');

const resolveApiBaseUrl = () => {
  const envUrl = stripTrailingSlashes(import.meta.env.VITE_API_URL);

  let base = envUrl;
  if (import.meta.env.PROD) {
    if (!base || isLocalUrl(base)) {
      base = DEFAULT_PROD_BACKEND_URL;
    }
  } else if (!base) {
    base = 'http://localhost:5000';
  }

  if (base.startsWith('http') && !base.endsWith('/api')) {
    return `${base}/api`;
  }
  return base;
};

const resolveSocketUrl = () => {
  const envUrl = stripTrailingSlashes(import.meta.env.VITE_SOCKET_URL);

  if (import.meta.env.PROD) {
    if (!envUrl || isLocalUrl(envUrl)) {
      return DEFAULT_PROD_BACKEND_URL;
    }
    return envUrl;
  }

  return envUrl || 'http://localhost:5000';
};

export const API_BASE_URL = resolveApiBaseUrl();
export const SOCKET_URL = resolveSocketUrl();
