'use client';

import { formatPounds, lineTotalPence, fromPence } from '@growthplug-care/shared-types';
import { EMPTY_LINE, MAXIMUM_LINES } from '../../constants/procurement';
import type { LineForm } from '../../interfaces/procurement.interface';

interface LineEditorProps {
  lines: LineForm[];
  onChange: (lines: LineForm[]) => void;
  errors?: string;
}

const numberOf = (text: string) => (text.trim() === '' ? 0 : Number(text));

/** The pounds value of one typed line; a line that is not a number yet counts as nothing. */
export function lineValuePence(line: LineForm): number {
  const quantity = numberOf(line.quantity);
  const price = numberOf(line.unitPrice);
  return Number.isFinite(quantity) && Number.isFinite(price) ? lineTotalPence(quantity, price) : 0;
}

export function linesTotalPence(lines: LineForm[]): number {
  return lines.reduce((sum, line) => sum + lineValuePence(line), 0);
}

/** Items with a live total. Each item is its own box so it reads well on a phone. */
export function LineEditor({ lines, onChange, errors }: LineEditorProps) {
  const set = (index: number, key: keyof LineForm, value: string) => onChange(lines.map((line, position) => (position === index ? { ...line, [key]: value } : line)));
  return (
    <div className="stack">
      {lines.map((line, index) => (
        <fieldset key={index} className="card" style={{ margin: 0 }}>
          <legend className="small-text muted">Item {index + 1}</legend>
          <div className="field">
            <label htmlFor={`line-description-${index}`}>What is it?</label>
            <input id={`line-description-${index}`} value={line.description} onChange={(event) => set(index, 'description', event.target.value)} maxLength={300} autoComplete="off" />
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor={`line-quantity-${index}`}>How many</label>
              <input id={`line-quantity-${index}`} type="number" inputMode="decimal" min="0" step="any" value={line.quantity} onChange={(event) => set(index, 'quantity', event.target.value)} />
            </div>
            <div className="field">
              <label htmlFor={`line-unit-${index}`}>Unit (optional)</label>
              <input id={`line-unit-${index}`} value={line.unit} onChange={(event) => set(index, 'unit', event.target.value)} placeholder="box, kg, each" maxLength={40} />
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor={`line-price-${index}`}>Price each (£)</label>
              <input id={`line-price-${index}`} type="number" inputMode="decimal" min="0" step="0.01" value={line.unitPrice} onChange={(event) => set(index, 'unitPrice', event.target.value)} />
            </div>
            <div className="field">
              <span className="muted small-text">Item total</span>
              <strong aria-live="polite">{formatPounds(fromPence(lineValuePence(line)))}</strong>
            </div>
          </div>
          {lines.length > 1 ? <button type="button" className="btn small" onClick={() => onChange(lines.filter((_, position) => position !== index))}>Remove this item</button> : null}
        </fieldset>
      ))}
      {errors ? <div className="alert r" role="alert">{errors}</div> : null}
      <div className="row between">
        <button type="button" className="btn" onClick={() => onChange([...lines, { ...EMPTY_LINE }])} disabled={lines.length >= MAXIMUM_LINES}>＋ Add another item</button>
        <div><span className="muted small-text">Total </span><strong style={{ fontSize: '1.2rem' }} aria-live="polite">{formatPounds(fromPence(linesTotalPence(lines)))}</strong></div>
      </div>
    </div>
  );
}

/** Checks typed lines and returns a plain-language problem, or an empty string. */
export function lineProblem(lines: LineForm[]): string {
  for (const [index, line] of lines.entries()) {
    const place = `Item ${index + 1}`;
    if (line.description.trim().length < 2) return `${place}: say what it is.`;
    const quantity = numberOf(line.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) return `${place}: enter how many.`;
    const price = line.unitPrice.trim() === '' ? NaN : Number(line.unitPrice);
    if (!Number.isFinite(price) || price < 0) return `${place}: enter the price each, even if it is 0.`;
  }
  return '';
}

export function linesToPayload(lines: LineForm[]) {
  return lines.map((line) => ({ description: line.description.trim(), quantity: Number(line.quantity), unit: line.unit.trim() || undefined, unitPrice: Number(line.unitPrice) }));
}
