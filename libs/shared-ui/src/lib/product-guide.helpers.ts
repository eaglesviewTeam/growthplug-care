import type { ProductGuide, ProductGuideBlock, ProductGuideSection } from '@growthplug-care/shared-types';

export const GUIDE_ANCHOR_DELIMITER = '--';
export const GUIDE_SEARCH_MIN_CHARACTERS = 2;
export const GUIDE_SEARCH_MAX_RESULTS = 12;

export interface ProductGuideSearchHit {
  guideKey: string;
  guideName: string;
  section: ProductGuideSection;
}

export function guideAnchor(guideKey: string, sectionId: string): string {
  return `${guideKey}${GUIDE_ANCHOR_DELIMITER}${sectionId}`;
}

/** Reads `#guide--section` from a location hash; null when it names nothing in `guides`. */
export function parseGuideAnchor(hash: string, guides: ProductGuide[]): { guideKey: string; sectionId: string } | null {
  const raw = hash.replace(/^#/, '');
  const at = raw.indexOf(GUIDE_ANCHOR_DELIMITER);
  if (at < 1) return null;
  const guide = guides.find((candidate) => candidate.key === raw.slice(0, at));
  const sectionId = raw.slice(at + GUIDE_ANCHOR_DELIMITER.length);
  return guide && sectionId ? { guideKey: guide.key, sectionId } : null;
}

export function blockText(block: ProductGuideBlock): string {
  switch (block.type) {
    case 'paragraph':
    case 'callout':
      return block.text;
    case 'steps':
    case 'list':
      return block.items.join(' ');
    case 'table':
      return [...block.headings, ...block.rows.flat()].join(' ');
  }
}

/** Sections whose title, summary or text hold every word of the query; title matches come first. */
export function searchGuides(guides: ProductGuide[], query: string, limit = GUIDE_SEARCH_MAX_RESULTS): ProductGuideSearchHit[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (query.trim().length < GUIDE_SEARCH_MIN_CHARACTERS) return [];
  const scored: Array<ProductGuideSearchHit & { score: number }> = [];
  for (const guide of guides) {
    for (const group of guide.groups) {
      for (const section of group.sections) {
        const title = section.title.toLowerCase();
        const body = `${section.summary} ${section.blocks.map(blockText).join(' ')}`.toLowerCase();
        if (!words.every((word) => title.includes(word) || body.includes(word))) continue;
        scored.push({ guideKey: guide.key, guideName: guide.name, section, score: words.every((word) => title.includes(word)) ? 0 : 1 });
      }
    }
  }
  return scored.sort((a, b) => a.score - b.score).slice(0, limit).map(({ score: _score, ...hit }) => hit);
}

/** Splits **bold** runs out of a line, so a block can name a button without any markup. */
export function splitBold(text: string): Array<{ text: string; bold: boolean }> {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part) => (part.startsWith('**') && part.endsWith('**') ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false }));
}
