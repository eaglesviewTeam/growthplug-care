import type { AuthenticatedProfile, CareHomeView } from '@growthplug-care/shared-types';

export type AuthStatus = 'loading' | 'ready' | 'anonymous';

export interface AuthState {
  status: AuthStatus;
  token: string | null;
  profile: AuthenticatedProfile | null;
  /** Restores the session from storage on first load. */
  hydrate: () => Promise<void>;
  /** Stores a token returned by sign-in, invitation or reset. */
  signIn: (token: string, profile: AuthenticatedProfile) => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

export interface CareHomeContextState {
  /** Empty means "all my care homes". */
  careHomeId: string;
  homes: CareHomeView[];
  loaded: boolean;
  setCareHomeId: (id: string) => void;
  loadHomes: () => Promise<void>;
}
