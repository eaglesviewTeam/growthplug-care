'use client';

import { useState } from 'react';
import { CheckboxField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import type { ReadingCategoryPanelProps } from '../../interfaces/reading-categories.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

const asNumber = (value: string) => (value.trim() === '' ? undefined : Number(value));

/** Add or change a kind of reading and the range the home expects. A reading outside it is flagged. */
export function ReadingCategoryPanel({ category, careHomeId, onClose, onSaved }: ReadingCategoryPanelProps) {
  const [name, setName] = useState(category?.name ?? '');
  const [numeric, setNumeric] = useState(category?.isNumeric ?? true);
  const [unit, setUnit] = useState(category?.unit ?? '');
  const [min, setMin] = useState(category?.normalMin?.toString() ?? '');
  const [max, setMax] = useState(category?.normalMax?.toString() ?? '');
  const [thisHomeOnly, setThisHomeOnly] = useState(!!category?.careHomeId || (!category && !!careHomeId));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      if (category) await services.care.readingCategories.update(category.id, { name, unit, normalMin: asNumber(min) ?? null, normalMax: asNumber(max) ?? null });
      else await services.care.readingCategories.create({ name, isNumeric: numeric, unit: unit || undefined, normalMin: asNumber(min), normalMax: asNumber(max), careHomeId: thisHomeOnly && careHomeId ? careHomeId : undefined });
      toast('Saved.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={category ? 'Change this reading' : 'New kind of reading'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || name.trim().length < 2}>{busy ? 'Saving…' : 'Save'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="stack">
        <TextField label="Name" value={name} onChange={setName} required />
        {!category ? <CheckboxField label="A number (untick for a written note)" checked={numeric} onChange={setNumeric} /> : null}
        {(category ? category.isNumeric : numeric) ? (
          <>
            <TextField label="Unit" value={unit} onChange={setUnit} hint="For example mmol/L or cm." />
            <TextField label="Lowest usual value" type="number" value={min} onChange={setMin} hint="A reading below this is flagged. Leave empty for no lower limit." />
            <TextField label="Highest usual value" type="number" value={max} onChange={setMax} hint="A reading above this is flagged. Leave empty for no upper limit." />
          </>
        ) : null}
        {!category && careHomeId ? <CheckboxField label="Only for the care home I have chosen" checked={thisHomeOnly} onChange={setThisHomeOnly} /> : null}
      </div>
    </SideSlider>
  );
}
