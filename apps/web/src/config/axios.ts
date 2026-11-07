import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { currentAccessToken, TEST_TOKEN } from './test-token';
import { refreshSession } from './session';
import { API_BASE } from './api';

export const axiosAuth = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosAuth.interceptors.request.use(async (config) => {
  const token = await currentAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An access token revoked or expired early: refresh once and retry.
axiosAuth.interceptors.response.use(undefined, async (error: AxiosError) => {
  const original = error.config as
    (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
  if (error.response?.status !== 401 || !original || original._retried || TEST_TOKEN) {
    throw error;
  }
  original._retried = true;
  const rejected = String(original.headers.Authorization ?? '').replace(/^Bearer /, '');
  const session = await refreshSession(rejected).catch(() => null);
  if (!session) throw error;
  original.headers.Authorization = `Bearer ${session.accessToken}`;
  return axiosAuth(original);
});
