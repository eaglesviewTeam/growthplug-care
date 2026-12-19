import type { ProductGuideSection } from '@growthplug-care/shared-types';
import { splitBold } from '../lib/product-guide.helpers';

const WIDTH = 720;
const LINE_CHARACTERS = 54;
const MAX_STEPS = 3;

const plain = (text: string) => splitBold(text).map((part) => part.text).join('');

/** Breaks text into lines of about the same length, at spaces. */
function wrap(text: string, limit: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && `${line} ${word}`.length > limit) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:]?$/, '')}…`; }
  return lines;
}

/** The first few steps of a section, as plain text, for the picture. */
function stepsOf(section: ProductGuideSection): string[] {
  const steps = section.blocks.find((block) => block.type === 'steps');
  if (steps && steps.type === 'steps') return steps.items.slice(0, MAX_STEPS).map(plain);
  const list = section.blocks.find((block) => block.type === 'list');
  if (list && list.type === 'list') return list.items.slice(0, MAX_STEPS).map(plain);
  return [section.summary];
}

/**
 * A generated sample picture for a guide section that has no screenshot yet: a simple drawing of the app with the
 * section's title and first steps. A platform admin replaces it by adding a real screenshot to the section.
 */
export function ProductGuideSampleImage({ section }: { section: ProductGuideSection }) {
  const steps = stepsOf(section);
  const heights = steps.map((step) => 22 + wrap(step, LINE_CHARACTERS, 2).length * 16);
  const total = 150 + heights.reduce((sum, height) => sum + height + 10, 0);
  let y = 142;
  return (
    <figure className="pg-shot pg-shot-sample">
      <svg viewBox={`0 0 ${WIDTH} ${total}`} role="img" aria-label={`Sample picture for ${section.title}`} width="100%" style={{ display: 'block', background: 'var(--bg)' }}>
        <rect x="0" y="0" width={WIDTH} height="34" fill="var(--surface)" stroke="var(--border)" />
        <circle cx="18" cy="17" r="5" fill="var(--red)" /><circle cx="36" cy="17" r="5" fill="var(--amber)" /><circle cx="54" cy="17" r="5" fill="var(--green)" />
        <rect x="90" y="9" width="340" height="16" rx="8" fill="var(--bg)" stroke="var(--border)" />
        <rect x="0" y="34" width="150" height={total - 34} fill="var(--surface)" stroke="var(--border)" />
        {[0, 1, 2, 3, 4].map((row) => <rect key={row} x="14" y={52 + row * 30} width={row === 1 ? 118 : 96} height="14" rx="7" fill={row === 1 ? 'var(--primary-soft)' : 'var(--border)'} />)}
        <text x="176" y="72" fontSize="22" fontWeight="700" fill="var(--text)">{wrap(section.title, 38, 1)[0]}</text>
        <rect x="176" y="86" width="420" height="10" rx="5" fill="var(--border)" />
        <rect x="176" y="104" width="260" height="10" rx="5" fill="var(--border)" />
        <rect x="560" y="52" width="130" height="30" rx="15" fill="var(--primary)" />
        <rect x="582" y="62" width="86" height="10" rx="5" fill="var(--primary-ink)" opacity=".85" />
        {steps.map((step, index) => {
          const top = y;
          y += heights[index] + 10;
          return (
            <g key={index}>
              <rect x="176" y={top} width="514" height={heights[index]} rx="12" fill="var(--surface)" stroke="var(--border)" />
              <circle cx="200" cy={top + heights[index] / 2} r="11" fill="var(--primary)" />
              <text x="200" y={top + heights[index] / 2 + 4} fontSize="12" fontWeight="700" textAnchor="middle" fill="var(--primary-ink)">{index + 1}</text>
              {wrap(step, LINE_CHARACTERS, 2).map((line, lineIndex) => <text key={lineIndex} x="222" y={top + 22 + lineIndex * 16} fontSize="13" fill="var(--text)">{line}</text>)}
            </g>
          );
        })}
      </svg>
      <figcaption>Sample picture. A platform admin can replace it with a real screenshot.</figcaption>
    </figure>
  );
}
