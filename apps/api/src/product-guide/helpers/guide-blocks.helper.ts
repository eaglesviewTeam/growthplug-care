import { BadRequestException } from '@nestjs/common';
import { PRODUCT_GUIDE_CALLOUT_KINDS, PRODUCT_GUIDE_LIMITS, type ProductGuideBlock } from '@growthplug-care/shared-types';

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const textList = (value: unknown, max: number): string[] | null =>
  Array.isArray(value) && value.length > 0 && value.length <= PRODUCT_GUIDE_LIMITS.itemCount && value.every((item) => isText(item, max)) ? (value as string[]).map((item) => item.trim()) : null;

/**
 * Checks and tidies the blocks a platform admin sends, so a saved section always draws. Nothing is trusted:
 * each block must be one of the known shapes, and every piece of text is bounded.
 */
export function validateGuideBlocks(blocks: unknown[]): ProductGuideBlock[] {
  if (blocks.length === 0 || blocks.length > PRODUCT_GUIDE_LIMITS.blockCount) {
    throw new BadRequestException(`A section needs between 1 and ${PRODUCT_GUIDE_LIMITS.blockCount} blocks.`);
  }
  return blocks.map((raw, index) => {
    const where = `Block ${index + 1}`;
    const block = raw as Record<string, unknown> | null;
    if (!block || typeof block !== 'object') throw new BadRequestException(`${where} is not valid.`);
    switch (block['type']) {
      case 'paragraph':
        if (!isText(block['text'], PRODUCT_GUIDE_LIMITS.textLength)) throw new BadRequestException(`${where}: write some text.`);
        return { type: 'paragraph', text: (block['text'] as string).trim() };
      case 'callout': {
        const kind = block['kind'];
        if (!(PRODUCT_GUIDE_CALLOUT_KINDS as readonly unknown[]).includes(kind) || !isText(block['text'], PRODUCT_GUIDE_LIMITS.textLength)) throw new BadRequestException(`${where}: a note needs a kind and some text.`);
        return { type: 'callout', kind: kind as 'note' | 'tip' | 'warning', text: (block['text'] as string).trim() };
      }
      case 'steps':
      case 'list': {
        const items = textList(block['items'], PRODUCT_GUIDE_LIMITS.textLength);
        if (!items) throw new BadRequestException(`${where}: add between 1 and ${PRODUCT_GUIDE_LIMITS.itemCount} lines.`);
        return { type: block['type'], items };
      }
      case 'table': {
        const headings = textList(block['headings'], 120);
        const rows = block['rows'];
        if (!headings || headings.length > PRODUCT_GUIDE_LIMITS.tableColumns || !Array.isArray(rows) || rows.length === 0 || rows.length > PRODUCT_GUIDE_LIMITS.tableRows) {
          throw new BadRequestException(`${where}: a table needs headings and at least one row.`);
        }
        const cleaned = rows.map((row) => {
          if (!Array.isArray(row) || row.length !== headings.length || !row.every((cell) => typeof cell === 'string' && cell.length <= PRODUCT_GUIDE_LIMITS.textLength)) {
            throw new BadRequestException(`${where}: every row needs one cell for each heading.`);
          }
          return (row as string[]).map((cell) => cell.trim());
        });
        return { type: 'table', headings, rows: cleaned };
      }
      default:
        throw new BadRequestException(`${where} has an unknown type.`);
    }
  });
}
