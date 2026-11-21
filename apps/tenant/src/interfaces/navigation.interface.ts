import type { ComponentType } from 'react';
import type { ModuleKey, PermissionKey } from '@growthplug-care/shared-types';

export interface NavItem {
  label: string;
  /** Items without a path are on the roadmap and shown as "Soon". */
  href?: string;
  icon: ComponentType<{ size?: number }>;
  module: ModuleKey;
  /** The item shows when the user holds any one of these, in any home. */
  anyOf?: PermissionKey[];
}

export interface NavSection {
  title: string;
  items: NavItem[];
}
