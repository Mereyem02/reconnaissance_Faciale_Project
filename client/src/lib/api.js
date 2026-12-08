import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const TOKEN_KEY = 'facetrack.token';

export const auth = {
  get token() {
    return localStorage.getItem(TOKEN_KEY);
  },
  set token(value) {
    if (value) localStorage.setItem(TOKEN_KEY, value);
    else localStorage.removeItem(TOKEN_KEY);
  },
};

export const api = axios.create({ baseURL: `${API_URL}/api` });

api.interceptors.request.use((config) => {
  const token = auth.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && !error.config.url.includes('/auth/login')) {
      auth.token = null;
      window.dispatchEvent(new Event('facetrack:logout'));
    }
    return Promise.reject(error);
  }
);

export const errorMessage = (err, fallback = 'Une erreur est survenue') =>
  err?.response?.data?.message || err?.message || fallback;

export const photoUrl = (fileName) => (fileName ? `${API_URL}/api/images/${encodeURIComponent(fileName)}` : null);
