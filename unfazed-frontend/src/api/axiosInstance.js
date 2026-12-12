import axios from 'axios';

export const STORAGE_KEY = 'unfazed_auth';
export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
export const SERVER_ROOT = API_BASE.replace(/\/api\/?$/, '');

const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  try {
    const auth = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (auth && auth.token) config.headers.Authorization = `Bearer ${auth.token}`;
  } catch {
    /* ignore corrupt storage */
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const data = err.response && err.response.data;
    // The backend's Entitlement Service says "upgrade needed" -> show the upgrade prompt
    if (err.response && err.response.status === 403 && data && data.code === 'UPGRADE_REQUIRED') {
      window.dispatchEvent(new CustomEvent('upgrade-required', { detail: data }));
    }
    if (err.response && err.response.status === 401 && localStorage.getItem(STORAGE_KEY)) {
      localStorage.removeItem(STORAGE_KEY);
      window.dispatchEvent(new Event('auth-expired'));
    }
    return Promise.reject(err);
  }
);

export const errMsg = (e) => (e.response && e.response.data && e.response.data.message) || e.message || 'Something went wrong';

export default api;
