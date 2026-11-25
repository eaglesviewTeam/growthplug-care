'use client';

import { useState } from 'react';
import { CheckboxField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { VEHICLE_INSPECTION_ITEMS, type VehicleDetail } from '@growthplug-care/shared-types';
import type { InspectionAnswer } from '../../interfaces/transport.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

/** The driver's checklist. Each item is a big OK or Problem button, so it can be done with one thumb. */
export function InspectionPanel({ vehicle, onClose, onRecorded }: { vehicle: VehicleDetail; onClose: () => void; onRecorded: (vehicle: VehicleDetail) => void }) {
  const canTakeOffRoad = usePermission('transport:edit', vehicle.careHomeId);
  const canRaise = usePermission('correctiveAction:create', vehicle.careHomeId);
  const [answers, setAnswers] = useState<Record<string, InspectionAnswer>>(() => Object.fromEntries(VEHICLE_INSPECTION_ITEMS.map((item) => [item, { ok: true, note: '' }])));
  const [mileage, setMileage] = useState(vehicle.mileage != null ? String(vehicle.mileage) : '');
  const [defects, setDefects] = useState('');
  const [takeOffRoad, setTakeOffRoad] = useState(false);
  const [raise, setRaise] = useState(false);
  const [busy, setBusy] = useState(false);
  const problems = VEHICLE_INSPECTION_ITEMS.filter((item) => !answers[item].ok);
  const set = (item: string, patch: Partial<InspectionAnswer>) => setAnswers((current) => ({ ...current, [item]: { ...current[item], ...patch } }));

  async function save() {
    if (problems.length && !defects.trim() && !problems.some((item) => answers[item].note.trim())) return toast('Describe what is wrong so it can be fixed.', 'error');
    setBusy(true);
    try {
      const updated = await services.transport.recordInspection(vehicle.id, {
        results: VEHICLE_INSPECTION_ITEMS.map((item) => ({ item, ok: answers[item].ok, note: answers[item].note.trim() || undefined })),
        defects: defects.trim() || undefined,
        mileage: mileage ? Number(mileage) : undefined,
        takeOffRoad: problems.length && takeOffRoad ? true : undefined,
        raiseAction: problems.length && raise ? true : undefined,
      });
      toast(problems.length ? 'Inspection recorded with problems.' : 'Inspection recorded: all clear.');
      onRecorded(updated);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={`Inspect ${vehicle.registration}`}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : problems.length ? `Record ${problems.length} problem${problems.length === 1 ? '' : 's'}` : 'Record: all clear'}</button></>}
    >
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {VEHICLE_INSPECTION_ITEMS.map((item) => (
          <li key={item} style={{ padding: '.7rem 0', borderBottom: '1px solid var(--border)' }}>
            <div style={{ marginBottom: '.4rem' }}>{item}</div>
            <div className="row" role="group" aria-label={item}>
              <button type="button" className={`btn small ${answers[item].ok ? 'primary' : ''}`} aria-pressed={answers[item].ok} onClick={() => set(item, { ok: true, note: '' })} style={{ minWidth: 96 }}>✓ OK</button>
              <button type="button" className={`btn small ${answers[item].ok ? '' : 'danger'}`} aria-pressed={!answers[item].ok} onClick={() => set(item, { ok: false })} style={{ minWidth: 96 }}>✕ Problem</button>
            </div>
            {!answers[item].ok ? <TextField label="What is wrong?" value={answers[item].note} onChange={(value) => set(item, { note: value })} /> : null}
          </li>
        ))}
      </ul>
      <TextField label="Mileage now" type="number" value={mileage} onChange={setMileage} />
      {problems.length ? (
        <>
          <TextAreaField label="Anything else wrong with the vehicle?" value={defects} onChange={setDefects} rows={3} />
          {canTakeOffRoad ? <CheckboxField label="Take this vehicle off the road until it is fixed" checked={takeOffRoad} onChange={setTakeOffRoad} /> : null}
          {canRaise ? <CheckboxField label="Raise a corrective action to get it fixed" checked={raise} onChange={setRaise} /> : null}
        </>
      ) : null}
    </SideSlider>
  );
}
