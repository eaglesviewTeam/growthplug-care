import { createApiClient, createServices } from '@growthplug-care/shared-services';
import { TOKEN_STORAGE_KEY } from '../constants/storage';

export function readToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    /* storage blocked: the session lasts until the tab closes */
  }
}

const api = createApiClient({
  baseUrl: process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:4100/api/v1',
  getToken: readToken,
  onUnauthorized: () => {
    writeToken(null);
    if (!window.location.pathname.startsWith('/login')) window.location.assign('/login/?expired=1');
  },
});

export const services = createServices(api);
