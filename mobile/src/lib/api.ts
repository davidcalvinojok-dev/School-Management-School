import { AxiosError, create } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const SESSION_KEY = 'school-management-session';
const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000';

export const api = create({
  baseURL: apiBaseUrl,
  timeout: 15000,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' }
});

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export async function readSession(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return globalThis.localStorage?.getItem(SESSION_KEY) ?? null;
  }
  return SecureStore.getItemAsync(SESSION_KEY);
}

export async function saveSession(value: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(SESSION_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(SESSION_KEY, value);
}

export async function clearSession(): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.removeItem(SESSION_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(SESSION_KEY);
}

api.interceptors.request.use(async (config) => {
  const serialized = await readSession();
  if (serialized) {
    const session = JSON.parse(serialized) as { token?: unknown };
    if (typeof session.token === 'string') {
      config.headers.Authorization = `Bearer ${session.token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ error?: { message?: string } }>) => {
    if (error.response?.status === 401 && !error.config?.url?.endsWith('/auth/login')) {
      await clearSession();
      unauthorizedHandler?.();
    }

    const message = error.response?.data?.error?.message;
    if (message) {
      error.message = message;
    } else if (!error.response) {
      error.message = 'Cannot reach the school server. Check your connection and API address.';
    }
    return Promise.reject(error);
  }
);

export type ApiEnvelope<T> = {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
};

export async function getData<T>(path: string): Promise<T> {
  const response = await api.get<ApiEnvelope<T>>(path);
  if (!response.data.success || response.data.data === undefined) {
    throw new Error(response.data.error?.message || 'The server returned an invalid response.');
  }
  return response.data.data;
}
