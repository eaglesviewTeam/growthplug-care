'use client';

import { useEffect, useState } from 'react';
import type { ActionReferenceOption, ActionReferenceSourceType } from '@growthplug-care/shared-types';
import { SelectField, TextField } from '@growthplug-care/shared-ui';
import { ACTION_REFERENCE_NOT_LISTED } from '../../constants/actions';
import { services } from '../../lib/api';

interface ActionReferenceFieldProps {
  label: string;
  careHomeId: string;
  /** Which kind of record to list. Regulatory breaches have no list, so they are typed. */
  sourceType: ActionReferenceSourceType | 'REGULATORY_BREACH';
  reference: string;
  onChange: (reference: string, sourceId: string | null) => void;
}

/**
 * Pick the report, mock inspection or audit this action is about. When the home has none to pick, or the right one is
 * not listed, the person types the reference instead.
 */
export function ActionReferenceField({ label, careHomeId, sourceType, reference, onChange }: ActionReferenceFieldProps) {
  const [options, setOptions] = useState<ActionReferenceOption[] | null>(null);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    setOptions(null);
    setTyping(false);
    if (!careHomeId || sourceType === 'REGULATORY_BREACH') { setOptions([]); return; }
    let cancelled = false;
    services.actions.referenceOptions(careHomeId, sourceType).then((rows) => { if (!cancelled) setOptions(rows); }).catch(() => { if (!cancelled) setOptions([]); });
    return () => { cancelled = true; };
  }, [careHomeId, sourceType]);

  if (!careHomeId) return <TextField label={label} value={reference} onChange={(value) => onChange(value, null)} hint="Choose the care home first to pick from its existing reports." />;
  if (!options) return <div className="skeleton" style={{ height: 56 }} aria-busy="true" />;
  if (!options.length || typing) {
    return (
      <>
        <TextField label={label} value={reference} onChange={(value) => onChange(value, null)} placeholder="e.g. the report or notice reference" hint={options.length ? undefined : 'None on record for this home yet, so type it in.'} />
        {options.length ? <button type="button" className="btn small" onClick={() => { setTyping(false); onChange('', null); }}>Pick from the list instead</button> : null}
      </>
    );
  }
  const selected = options.find((option) => option.reference === reference);
  return (
    <SelectField
      label={label}
      value={selected?.reference ?? ''}
      placeholder="Choose…"
      onChange={(value) => {
        if (value === ACTION_REFERENCE_NOT_LISTED) { setTyping(true); onChange('', null); return; }
        const picked = options.find((option) => option.reference === value);
        onChange(picked?.reference ?? '', picked?.id ?? null);
      }}
      options={[...options.map((option) => ({ value: option.reference, label: option.label })), { value: ACTION_REFERENCE_NOT_LISTED, label: 'Not listed, I will type it' }]}
      hint="Existing reports for this home. Pick one so the action stays linked to it."
    />
  );
}
