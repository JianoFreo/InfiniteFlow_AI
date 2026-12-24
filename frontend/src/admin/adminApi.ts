import axios, { isAxiosError } from "axios";
import { API_BASE_URL } from "../lib/env.config";

/**
 * The admin's own session, separate from the app's. The admin is not a user: this token only opens /api/admin,
 * and it ends when the tab closes.
 */
const TOKEN_KEY = "tweenly-admin-token";
export const ADMIN_EXPIRED = "admin-expired";

let memoryToken: string | null = null;

export const getAdminToken = () => {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? memoryToken;
  } catch {
    return memoryToken;
  }
};

export const setAdminToken = (token: string | null) => {
  memoryToken = token;
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage blocked: the session just won't survive a reload
  }
};

export const adminApi = axios.create({ baseURL: `${API_BASE_URL}/api/admin`, timeout: 20_000 });

adminApi.interceptors.request.use((config) => {
  const token = getAdminToken();
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

adminApi.interceptors.response.use(undefined, (err: unknown) => {
  if (isAxiosError(err) && err.response?.status === 401 && getAdminToken()) {
    setAdminToken(null);
    window.dispatchEvent(new Event(ADMIN_EXPIRED));
  }
  return Promise.reject(err);
});
