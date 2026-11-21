import { create } from 'zustand';
import type { AuthenticatedProfile } from '@growthplug-care/shared-types';
import { readToken, services, writeToken } from '../lib/api';

interface AdminAuthState {
  status: 'loading' | 'ready' | 'anonymous';
  profile: AuthenticatedProfile | null;
  hydrate: () => Promise<void>;
  signIn: (token: string, profile: AuthenticatedProfile) => void;
  signOut: () => void;
}

export const useAuthStore = create<AdminAuthState>((set) => ({
  status: 'loading',
  profile: null,
  async hydrate() {
    if (!readToken()) return set({ status: 'anonymous', profile: null });
    try {
      set({ status: 'ready', profile: await services.platform.me() });
    } catch {
      writeToken(null);
      set({ status: 'anonymous', profile: null });
    }
  },
  signIn(token, profile) {
    writeToken(token);
    set({ status: 'ready', profile });
  },
  signOut() {
    writeToken(null);
    set({ status: 'anonymous', profile: null });
  },
}));
