export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;
export const MFA_CHALLENGE_MINUTES = 5;
export const DEFAULT_SESSION_HOURS = 12;
export const DEFAULT_INVITATION_HOURS = 72;
export const DEFAULT_RESET_MINUTES = 30;
export const SESSION_TOUCH_INTERVAL_MS = 60_000;
export const MFA_ISSUER = 'GrowthPlug Care';

/** At least 10 characters with a letter and a number; deliberately no forced symbols. */
export const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{10,128}$/;
export const PASSWORD_MESSAGE = 'Password must be at least 10 characters and include a letter and a number.';
