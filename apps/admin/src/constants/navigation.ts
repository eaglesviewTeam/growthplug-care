export interface PlatformNavigationItem {
  href: string;
  label: string;
  /** Other path prefixes that keep this tab highlighted. */
  alsoActiveFor?: string[];
}

export const PLATFORM_NAVIGATION: PlatformNavigationItem[] = [
  { href: '/dashboard/', label: 'Dashboard' },
  { href: '/organisations/', label: 'Organisations' },
  { href: '/admins/', label: 'Platform users' },
  { href: '/packages/', label: 'Packages' },
  { href: '/ai-models/', label: 'AI models' },
  { href: '/audit/', label: 'Audit log' },
  { href: '/guides/', label: 'Product guide' },
  { href: '/whats-new/', label: 'What’s new' },
  { href: '/support-links/', label: 'Support links' },
];
