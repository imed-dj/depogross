import axios from 'axios';

export const DEFAULT_API_URL =
  import.meta.env.VITE_API_URL || 'https://dominopos1.com/mehdigros123412341234';

export function getApiBaseUrl() {
  return (localStorage.getItem('api_url') || DEFAULT_API_URL).replace(/\/+$/, '');
}

export function setApiBaseUrl(url) {
  const cleaned = (url || '').trim().replace(/\/+$/, '');
  if (cleaned) {
    localStorage.setItem('api_url', cleaned);
  } else {
    localStorage.removeItem('api_url');
  }
}

const api = axios.create();

api.interceptors.request.use(
  (config) => {
    config.baseURL = getApiBaseUrl();
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
