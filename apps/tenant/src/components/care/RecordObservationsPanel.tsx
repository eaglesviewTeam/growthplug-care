'use client';

import { useEffect, useMemo, useState } from 'react';
import { SideSlider, toast } from '@growthplug-care/shared-ui';
import type { ObservationType, ObservationsRecorded, ReadingCategoryView } from '@growthplug-care/shared-types';
import { OBSERVATION_FIELD_SETS, OBSERVATION_TYPE_OPTIONS } from '../../constants/care';
import type { ObservationDraft, ObservationFieldSet } from '../../interfaces/care.interface';
import type { StagedEvidence } from '../../interfaces/evidence-capture.interface';
import { services } from '../../lib/api';
import { careRecordTarget, uploadStagedEvidence } from '../../lib/evidence-capture';
import { EvidenceCapture } from '../evidence/EvidenceCapture';
import { messageOf } from '../../lib/validation';

interface RecordObservationsPanelProps {
  resident: { id: string; name: string; reference: string };
  onClose: () => void;
  onSaved: (result: ObservationsRecorded) => void;
}

const EMPTY: ObservationDraft = { primary: '', secondary: '', text: '', note: '' };
const CUSTOM_PREFIX = 'custom:';
const keyOf = (set: ObservationFieldSet) => `${set.categoryId ?? set.type}:${set.unit ?? ''}`;

/** The local date and time in the form a datetime-local input uses. */
const localNow = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
};

/** Quick entry: large inputs and buttons for use on a tablet or phone at the bedside. */
export function RecordObservationsPanel({ resident, onClose, onSaved }: RecordObservationsPanelProps) {
  const [type, setType] = useState<string>('VITALS');
  const [categories, setCategories] = useState<ReadingCategoryView[]>([]);
  const [when, setWhen] = useState(localNow);
  const [drafts, setDrafts] = useState<Record<string, ObservationDraft>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [savedCount, setSavedCount] = useState(0);
  const [evidence, setEvidence] = useState<StagedEvidence[]>([]);
  useEffect(() => {
    services.care.readingCategories.list().then((rows) => setCategories(rows.filter((row) => row.isActive))).catch(() => setCategories([]));
  }, []);
  const category = type.startsWith(CUSTOM_PREFIX) ? categories.find((row) => row.id === type.slice(CUSTOM_PREFIX.length)) : undefined;
  const fieldSets: ObservationFieldSet[] = category
    ? [{ type: 'OTHER', categoryId: category.id, label: category.name, ...(category.unit ? { unit: category.unit } : {}), ...(category.isNumeric ? { hint: category.normalMin !== null || category.normalMax !== null ? `Usual range ${category.normalMin ?? 'any'} to ${category.normalMax ?? 'any'}${category.unit ? ` ${category.unit}` : ''}` : undefined, primary: { label: category.unit ?? 'Value', step: 'any' } } : { text: true }) }]
    : OBSERVATION_FIELD_SETS[(OBSERVATION_FIELD_SETS[type as ObservationType] ? type : 'VITALS') as ObservationType];
  const draft = (set: ObservationFieldSet) => drafts[keyOf(set)] ?? EMPTY;
  const change = (set: ObservationFieldSet, patch: Partial<ObservationDraft>) => setDrafts((current) => ({ ...current, [keyOf(set)]: { ...(current[keyOf(set)] ?? EMPTY), ...patch } }));

  const entries = useMemo(
    () =>
      fieldSets
        .filter((set) => set.choices || set.text ? !!(drafts[keyOf(set)]?.text) : !!drafts[keyOf(set)]?.primary)
        .map((set) => {
          const value = drafts[keyOf(set)] ?? EMPTY;
          return {
            type: set.type,
            ...(set.categoryId ? { categoryId: set.categoryId } : {}),
            ...(set.unit && !set.categoryId ? { unit: set.unit } : {}),
            ...(set.choices || set.text ? { valueText: value.text.trim() } : { valueNumber: Number(value.primary) }),
            ...(set.secondary && value.secondary ? { valueSecondary: Number(value.secondary) } : {}),
            ...(value.note.trim() ? { note: value.note.trim() } : {}),
          };
        }),
    [drafts, fieldSets],
  );

  async function save(another: boolean) {
    if (!entries.length) return setError('Fill in at least one reading.');
    if (!when) return setError('Say when this was taken.');
    setBusy(true);
    setError('');
    try {
      const result = await services.care.observations.record({ residentId: resident.id, recordedAt: new Date(when).toISOString(), entries });
      const failed = await uploadStagedEvidence(evidence, careRecordTarget(resident.id, `${category?.name ?? OBSERVATION_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? 'Readings'} evidence`));
      if (failed) toast(`${failed} file${failed === 1 ? '' : 's'} could not be added.`, 'error');
      toast(result.flaggedCount ? `Saved. ${result.flaggedCount} reading${result.flaggedCount === 1 ? '' : 's'} flagged for a clinical lead.` : 'Saved.');
      onSaved(result);
      if (another) {
        setDrafts({});
        setEvidence([]);
        setSavedCount((count) => count + 1);
        setWhen(localNow());
      } else {
        onClose();
      }
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  const bigInput = { fontSize: '1.25rem', minHeight: 52 } as const;

  return (
    <SideSlider
      title={`Record for ${resident.name}`}
      open
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Close</button>
          <button type="button" className="btn" onClick={() => save(true)} disabled={busy}>Save and add another</button>
          <button type="button" className="btn primary" onClick={() => save(false)} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </>
      }
    >
      <p className="muted small-text" style={{ marginTop: 0 }}>{resident.reference}. Readings cannot be changed once saved. To correct one, save a new reading.</p>
      {savedCount ? <div className="alert g" role="status">{savedCount} saved. Add the next one.</div> : null}
      {error ? <div className="alert r" role="alert">{error}</div> : null}

      <div role="group" aria-label="What are you recording?" className="row" style={{ marginBottom: '1rem' }}>
        {OBSERVATION_TYPE_OPTIONS.map((option) => (
          <button key={option.value} type="button" className={`btn${type === option.value ? ' primary' : ''}`} aria-pressed={type === option.value} onClick={() => setType(option.value)}>{option.label}</button>
        ))}
        {categories.map((row) => (
          <button key={row.id} type="button" className={`btn${type === `${CUSTOM_PREFIX}${row.id}` ? ' primary' : ''}`} aria-pressed={type === `${CUSTOM_PREFIX}${row.id}`} onClick={() => setType(`${CUSTOM_PREFIX}${row.id}`)}>{row.name}</button>
        ))}
      </div>

      <div className="field">
        <label htmlFor="observation-when">When was this taken?</label>
        <input id="observation-when" type="datetime-local" value={when} max={localNow()} onChange={(event) => setWhen(event.target.value)} style={bigInput} />
      </div>

      {fieldSets.map((set) => (
        <fieldset key={keyOf(set)} style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
          <legend style={{ fontWeight: 600, marginBottom: '.4rem' }}>{set.label}</legend>
          {set.hint ? <div className="muted small-text" style={{ marginBottom: '.4rem' }}>{set.hint}</div> : null}
          {set.choices ? (
            <div className="row">
              {set.choices.map((choice) => (
                <button key={choice} type="button" className={`btn${draft(set).text === choice ? ' primary' : ''}`} aria-pressed={draft(set).text === choice} onClick={() => change(set, { text: choice })}>{choice}</button>
              ))}
            </div>
          ) : set.text ? (
            <textarea aria-label={set.label} rows={3} value={draft(set).text} onChange={(event) => change(set, { text: event.target.value })} maxLength={500} style={{ fontSize: '1.1rem', width: '100%' }} />
          ) : (
            <div className="form-grid">
              <div className="field">
                <label htmlFor={`${keyOf(set)}-primary`}>{set.primary?.label}</label>
                <input id={`${keyOf(set)}-primary`} type="number" inputMode="decimal" step={set.primary?.step} min={set.primary?.min} max={set.primary?.max} value={draft(set).primary} onChange={(event) => change(set, { primary: event.target.value })} style={bigInput} />
              </div>
              {set.secondary ? (
                <div className="field">
                  <label htmlFor={`${keyOf(set)}-secondary`}>{set.secondary.label}</label>
                  <input id={`${keyOf(set)}-secondary`} type="number" inputMode="decimal" step={set.secondary.step} min={set.secondary.min} max={set.secondary.max} value={draft(set).secondary} onChange={(event) => change(set, { secondary: event.target.value })} style={bigInput} />
                </div>
              ) : null}
            </div>
          )}
          <div className="field" style={{ marginTop: '.6rem' }}>
            <label htmlFor={`${keyOf(set)}-note`}>Note <span className="muted small-text">(optional)</span></label>
            <textarea id={`${keyOf(set)}-note`} rows={2} value={draft(set).note} maxLength={1000} onChange={(event) => change(set, { note: event.target.value })} style={{ width: '100%' }} />
          </div>
        </fieldset>
      ))}
      <EvidenceCapture label="Photo or file as evidence" items={evidence} onChange={setEvidence} />
    </SideSlider>
  );
}
