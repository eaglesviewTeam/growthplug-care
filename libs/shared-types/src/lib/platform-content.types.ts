/** What kind of news a "What's new" entry is. */
export const ANNOUNCEMENT_CATEGORIES = ['NEW_FEATURE', 'IMPROVEMENT', 'FIX', 'NOTICE'] as const;
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];
export const ANNOUNCEMENT_CATEGORY_LABELS: Record<AnnouncementCategory, string> = { NEW_FEATURE: 'New', IMPROVEMENT: 'Improved', FIX: 'Fixed', NOTICE: 'Notice' };

export const ANNOUNCEMENT_LIMITS = { titleMin: 3, titleMax: 120, bodyMin: 3, bodyMax: 4000 } as const;

/** One "What's new" entry, written once by a platform administrator and shown to every organisation. */
export interface AnnouncementView {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  /** Null while it is still a draft. */
  publishedAt: string | null;
  /** True when it was published after the person last opened What's new. Always false in the admin list. */
  isUnread: boolean;
}

export interface WhatsNewView {
  entries: AnnouncementView[];
  unreadCount: number;
}

export interface SaveAnnouncementInput {
  title: string;
  body: string;
  category: AnnouncementCategory;
  /** True to show it to everyone now; false to keep it as a draft. */
  isPublished: boolean;
}

/** A link opens a web page; a document opens a file. */
export const SUPPORT_RESOURCE_KINDS = ['LINK', 'DOCUMENT'] as const;
export type SupportResourceKind = (typeof SUPPORT_RESOURCE_KINDS)[number];
export const SUPPORT_RESOURCE_KIND_LABELS: Record<SupportResourceKind, string> = { LINK: 'Web page', DOCUMENT: 'Document' };

export const SUPPORT_RESOURCE_LIMITS = { titleMax: 160, descriptionMax: 600, urlMax: 500, count: 200 } as const;

/** A link or document every organisation can open from the Support page. */
export interface SupportResourceView {
  id: string;
  title: string;
  description: string | null;
  url: string;
  kind: SupportResourceKind;
  sortOrder: number;
  isPublished: boolean;
}

export interface SaveSupportResourceInput {
  title: string;
  description: string | null;
  url: string;
  kind: SupportResourceKind;
  sortOrder: number;
  isPublished: boolean;
}
