import { create } from 'zustand';
import { readToken, services, writeToken } from '../lib/api';
import type { AuthState } from '../interfaces/auth.interface';

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'loading',
  token: null,
  profile: null,

  async hydrate() {
    const token = readToken();
    if (!token) return set({ status: 'anonymous', token: null, profile: null });
    try {
      const profile = await services.auth.me();
      set({ status: 'ready', token, profile });
    } catch {
      writeToken(null);
      set({ status: 'anonymous', token: null, profile: null });
    }
  },

  signIn(token, profile) {
    writeToken(token);
    set({ status: 'ready', token, profile });
  },

  async refreshProfile() {
    if (!get().token) return;
    set({ profile: await services.auth.me() });
  },

  async signOut() {
    try {
      await services.auth.logout();
    } catch {
      /* the token is discarded either way */
    }
    writeToken(null);
    set({ status: 'anonymous', token: null, profile: null });
  },
}));
