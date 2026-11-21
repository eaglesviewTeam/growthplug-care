import type { ModuleKey } from './modules.constants';
import type { ResolvedAccess } from './permissions.types';

/** What the API attaches to `request.user` after authentication. */
export interface RequestUser {
  id: string;
  accountType: 'user' | 'admin';
  organisationId: string | null;
  name: string;
  email: string;
  sessionId?: string;
  mustChangePassword?: boolean;
  access: ResolvedAccess;
}

export interface JwtPayload {
  sub: string;
  accountType: 'user' | 'admin';
  sessionId?: string;
}

export interface AuthenticatedProfile {
  id: string;
  accountType: 'user' | 'admin';
  displayName: string;
  email: string;
  jobTitle: string | null;
  organisationId: string | null;
  organisationName: string | null;
  logoUrl: string | null;
  enabledModules: ModuleKey[];
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  access: ResolvedAccess;
}

export interface LoginResult {
  /** Present unless a second factor is still required. */
  token?: string;
  mfaRequired?: boolean;
  /** Short-lived token that only proves the password step, for `mfa/verify`. */
  mfaChallengeToken?: string;
  profile?: AuthenticatedProfile;
}

export interface InvitationDetails {
  email: string;
  displayName: string;
  organisationName: string;
  purpose: 'INVITATION' | 'PASSWORD_RESET';
}

export interface MfaEnrolment {
  secret: string;
  otpauthUrl: string;
}
