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
  /** Items sharing a group become one child of the section in the sidebar; its pages are the tabs on the page. Keep a section to three children. */
  group?: string;
}

/** One line in a section's menu in the sidebar. */
export interface SectionMenuEntry {
  label: string;
  /** Heading this line sits under in the sidebar; consecutive lines sharing one are listed together. */
  group?: string;
  /** Icon shown beside the group heading. */
  groupIcon?: ComponentType<{ size?: number }>;
  href?: string;
  icon?: ComponentType<{ size?: number }>;
  /** Open only on this exact path, not on pages beneath it. */
  exact?: boolean;
  /** Paths that also count as this entry being open, such as a requirement's detail page. */
  alsoActiveFor?: string[];
  /** The NAV_SECTIONS item whose permission shows this line; defaults to its own path. */
  gate?: string;
  /** Extra permission, any one of which shows the line. */
  anyOf?: PermissionKey[];
  /** Pages that appear as tabs across the top of the page when this line is open. Lines without a path are planned. */
  children?: SectionMenuEntry[];
}

/**
 * One main sidebar entry. Its items become the tabs across the top of the page. A section with a `menu` instead
 * opens in the sidebar to show that grouped list, and a section with `expandable` or grouped items opens to its children.
 */
export interface NavSection {
  title: string;
  icon: ComponentType<{ size?: number }>;
  items: NavItem[];
  /** Every page of the section is its own child in the sidebar, rather than being grouped. */
  expandable?: boolean;
  /** Each group of pages is one line in the sidebar, and its pages are the tabs across the top of the page. */
  groupTabs?: boolean;
  menu?: SectionMenuEntry[];
}
