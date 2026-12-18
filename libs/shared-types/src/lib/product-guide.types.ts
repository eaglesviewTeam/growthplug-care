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
