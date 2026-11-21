import type { PermissionAction } from '@growthplug-care/shared-types';

export interface ResourceCatalogue {
  actions: PermissionAction[];
  resources: Array<{ resource: string; label: string; actions: PermissionAction[] }>;
}
