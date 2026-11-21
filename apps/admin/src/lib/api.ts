import { createApiClient, createServices } from '@growthplug-care/shared-services';
import { ADMIN_TOKEN_STORAGE_KEY } from '../constants/storage';

export function readToken(): string | null {
  try {
    return window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    /* storage blocked */
  }
}

const api = createApiClient({
  baseUrl: process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:4100/api/v1',
  getToken: readToken,
  onUnauthorized: () => {
    writeToken(null);
    if (!window.location.pathname.startsWith('/login')) window.location.assign('/login/');
  },
});

export const services = createServices(api);
