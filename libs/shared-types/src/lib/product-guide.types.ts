/** One piece of a guide section. Text may use **bold** for the names of buttons and pages. */
export type ProductGuideBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'steps'; items: string[] }
  | { type: 'list'; items: string[] }
  | { type: 'callout'; kind: 'note' | 'tip' | 'warning'; text: string }
  | { type: 'table'; headings: string[]; rows: string[][] };

export interface ProductGuideSection {
  /** Used in the address (#guide--id), so it stays the same once published. */
  id: string;
  title: string;
  /** One line shown in search results and under the title. */
  summary: string;
  blocks: ProductGuideBlock[];
}

export interface ProductGuideGroup {
  title: string;
  sections: ProductGuideSection[];
}

export interface ProductGuide {
  key: string;
  name: string;
  /** Who the guide is written for. */
  audience: string;
  groups: ProductGuideGroup[];
}

/** A screenshot a platform admin has added to a guide section. The picture itself is fetched by id. */
export interface ProductGuideImageView {
  id: string;
  guideKey: string;
  sectionId: string;
  caption: string;
  sortOrder: number;
}

/** Wording a platform admin has changed. It replaces the built-in title, summary and blocks of that section. */
export interface ProductGuideSectionTextView {
  guideKey: string;
  sectionId: string;
  title: string;
  summary: string;
  blocks: ProductGuideBlock[];
}

/** Everything a platform admin has added to the built-in guides. */
export interface ProductGuideMedia {
  images: ProductGuideImageView[];
  sections: ProductGuideSectionTextView[];
}

export const PRODUCT_GUIDE_BLOCK_TYPES = ['paragraph', 'steps', 'list', 'callout', 'table'] as const;
export const PRODUCT_GUIDE_CALLOUT_KINDS = ['note', 'tip', 'warning'] as const;
export const PRODUCT_GUIDE_LIMITS = { titleLength: 160, summaryLength: 400, caption: 200, blockCount: 40, textLength: 2000, itemCount: 30, tableRows: 30, tableColumns: 6, imageBytes: 5 * 1024 * 1024, imagesPerSection: 8 } as const;
