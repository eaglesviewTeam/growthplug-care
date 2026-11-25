/** Product modules an organisation can subscribe to. */
export const MODULE_KEYS = [
  'home',
  'governance',
  'people',
  'reports',
  'administration',
  'residents',
  'operations',
  'business',
  'ai',
] as const;
export type ModuleKey = (typeof MODULE_KEYS)[number];

/** Modules switched on by each subscription package. */
export const PACKAGE_MODULES: Record<string, ModuleKey[]> = {
  GOVERNANCE_COMPLIANCE: ['home', 'governance', 'people', 'reports', 'administration'],
  OPERATIONS: ['home', 'governance', 'people', 'reports', 'administration', 'residents', 'operations'],
  FULL_PLATFORM: [...MODULE_KEYS],
};
