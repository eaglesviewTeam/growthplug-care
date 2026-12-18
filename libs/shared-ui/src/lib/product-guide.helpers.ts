import type { ProductGuide, ProductGuideBlock, ProductGuideSection, ProductGuideSectionTextView } from '@growthplug-care/shared-types';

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

export const guideSectionKey = (guideKey: string, sectionId: string) => `${guideKey}/${sectionId}`;

/** The guides with every edited section's title, summary and blocks swapped in; sections never edited are untouched. */
export function applyGuideEdits(guides: ProductGuide[], edits: ProductGuideSectionTextView[]): ProductGuide[] {
  if (!edits.length) return guides;
  const byKey = new Map(edits.map((edit) => [guideSectionKey(edit.guideKey, edit.sectionId), edit]));
  return guides.map((guide) => ({
    ...guide,
    groups: guide.groups.map((group) => ({
      ...group,
      sections: group.sections.map((section) => {
        const edit = byKey.get(guideSectionKey(guide.key, section.id));
        return edit ? { ...section, title: edit.title, summary: edit.summary, blocks: edit.blocks } : section;
      }),
    })),
  }));
}

/** One line of editable text for each kind of block, and back again; a table is its headings, then a row per line, cells split by a bar. */
export interface GuideBlockDraft {
  type: ProductGuideBlock['type'];
  kind: 'note' | 'tip' | 'warning';
  text: string;
}

export function blockToDraft(block: ProductGuideBlock): GuideBlockDraft {
  switch (block.type) {
    case 'paragraph':
      return { type: 'paragraph', kind: 'note', text: block.text };
    case 'callout':
      return { type: 'callout', kind: block.kind, text: block.text };
    case 'steps':
    case 'list':
      return { type: block.type, kind: 'note', text: block.items.join('\n') };
    case 'table':
      return { type: 'table', kind: 'note', text: [block.headings, ...block.rows].map((row) => row.join(' | ')).join('\n') };
  }
}

/** Turns a draft back into a block, or explains what is wrong in words a person can act on. */
export function draftToBlock(draft: GuideBlockDraft, position: number): { block?: ProductGuideBlock; error?: string } {
  const text = draft.text.trim();
  const where = `Block ${position}`;
  if (!text) return { error: `${where} is empty. Write something, or remove the block.` };
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  switch (draft.type) {
    case 'paragraph':
      return { block: { type: 'paragraph', text } };
    case 'callout':
      return { block: { type: 'callout', kind: draft.kind, text } };
    case 'steps':
    case 'list':
      return { block: { type: draft.type, items: lines } };
    case 'table': {
      const [headingLine, ...rowLines] = lines;
      const headings = (headingLine ?? '').split('|').map((cell) => cell.trim());
      const rows = rowLines.map((line) => line.split('|').map((cell) => cell.trim()));
      if (!rows.length) return { error: `${where}: a table needs a line of headings and at least one row below it.` };
      if (rows.some((row) => row.length !== headings.length)) return { error: `${where}: every row needs ${headings.length} cells, split by a | bar, to match the headings.` };
      return { block: { type: 'table', headings, rows } };
    }
  }
}
