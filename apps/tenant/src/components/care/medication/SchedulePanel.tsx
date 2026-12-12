'use client';

import { useEffect, useState } from 'react';
import { CheckboxField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import type { SchedulePanelProps } from '../../../interfaces/medication-administration.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

/** Set when a medicine is due, or mark it as needed. Each change is kept in the audit log. */
export function SchedulePanel({ medicationId, medicationName, onClose, onSaved }: SchedulePanelProps) {
  const [times, setTimes] = useState('08:00, 20:00');
  const [asNeeded, setAsNeeded] = useState(false);
  const [witness, setWitness] = useState(false);
  const [minGap, setMinGap] = useState('');
  const [maxPerDay, setMaxPerDay] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.careMedication.schedules().then((all) => {
      const current = all.find((row) => row.medicationId === medicationId);
      if (!current) return;
      setTimes(current.times.join(', '));
      setAsNeeded(current.isAsNeeded);
      setWitness(current.requiresWitness);
      setMinGap(current.minGapMinutes?.toString() ?? '');
      setMaxPerDay(current.maxPerDay?.toString() ?? '');
    }).catch(() => undefined);
  }, [medicationId]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await services.careMedication.saveSchedule({ medicationId, isAsNeeded: asNeeded, times: asNeeded ? [] : times.split(',').map((time) => time.trim()).filter(Boolean), requiresWitness: witness, minGapMinutes: asNeeded && minGap ? Number(minGap) : undefined, maxPerDay: asNeeded && maxPerDay ? Number(maxPerDay) : undefined });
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
    <SideSlider title={`Times for ${medicationName}`} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="stack">
        <CheckboxField label="Only when needed (no fixed times)" checked={asNeeded} onChange={setAsNeeded} />
        {asNeeded ? (
          <>
            <TextField label="Least time between doses (minutes)" type="number" value={minGap} onChange={setMinGap} />
            <TextField label="Most doses in a day" type="number" value={maxPerDay} onChange={setMaxPerDay} />
          </>
        ) : (
          <TextField label="Times of day" value={times} onChange={setTimes} hint="24-hour times, separated by commas, like 08:00, 20:00." />
        )}
        <CheckboxField label="A second person must check each dose (for example controlled drugs)" checked={witness} onChange={setWitness} />
        <p className="muted small-text">Doses can be given from an hour before to an hour after the time. After four hours they show as missed.</p>
      </div>
    </SideSlider>
  );
}
