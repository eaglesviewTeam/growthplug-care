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

/** One main sidebar entry. Its items become the tabs across the top of the page. */
export interface NavSection {
  title: string;
  icon: ComponentType<{ size?: number }>;
  items: NavItem[];
}
