import type { PermissionKey, ProductGuide } from '@growthplug-care/shared-types';
import { ADMINISTRATOR_GUIDE } from './administrator.guide';
import { CARE_STAFF_GUIDE } from './care-staff.guide';
import { MANAGER_GUIDE } from './manager.guide';

export interface GatedGuide {
  guide: ProductGuide;
  /** The guide shows when the person holds any one of these. Without it, everyone sees it. */
  anyOf?: PermissionKey[];
}

export const TENANT_GUIDES: GatedGuide[] = [
  { guide: CARE_STAFF_GUIDE },
  { guide: MANAGER_GUIDE, anyOf: ['compliance:view', 'audit:view', 'correctiveAction:view', 'document:create'] },
  { guide: ADMINISTRATOR_GUIDE, anyOf: ['organisation:view', 'user:view', 'role:view'] },
];
