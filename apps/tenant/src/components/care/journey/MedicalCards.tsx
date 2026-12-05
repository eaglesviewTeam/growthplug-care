'use client';

import { useState } from 'react';
import { SideSlider, StatusBadge, TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import type { CareJourney, MedicationView } from '@growthplug-care/shared-types';
import { EMPTY_DIAGNOSIS, EMPTY_MEDICATION } from '../../../constants/care-journey';
import type { MedicalCardsProps } from '../../../interfaces/care-journey.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

/** Diagnoses and the medicines a resident takes. This is a record, not a medication administration chart. */
export function MedicalCards({ journey, onChange }: MedicalCardsProps) {
  const residentId = journey.resident.id;
  const canManage = journey.permissions.canManage;
  const [panel, setPanel] = useState<'diagnosis' | 'medication' | null>(null);
  const [diagnosis, setDiagnosis] = useState(EMPTY_DIAGNOSIS);
  const [medication, setMedication] = useState(EMPTY_MEDICATION);
  const [stopping, setStopping] = useState<MedicationView | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const close = () => { setPanel(null); setStopping(null); setError(''); setReason(''); setDiagnosis(EMPTY_DIAGNOSIS); setMedication(EMPTY_MEDICATION); };
  const filled = (values: Record<string, string>) => Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim()));

  async function run(action: () => Promise<CareJourney>) {
    try {
      onChange(await action());
      toast('Saved.');
      close();
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  const save = () =>
    run(() => (stopping ? services.careJourney.stopMedication(residentId, stopping.id, reason) : panel === 'diagnosis' ? services.careJourney.saveDiagnosis(residentId, filled(diagnosis)) : services.careJourney.addMedication(residentId, filled(medication))));

  return (
    <div className="grid auto" style={{ marginTop: '1rem' }}>
      <section className="card">
        <div className="row between"><h3 style={{ margin: 0 }}>Diagnoses</h3>{canManage ? <button type="button" className="btn small" onClick={() => setPanel('diagnosis')}>Add</button> : null}</div>
        {!journey.diagnoses.length ? <p className="muted">None recorded.</p> : null}
        <ul className="timeline">
          {journey.diagnoses.map((item) => (
            <li key={item.id} style={{ display: 'block' }}>
              <div className="cell-title">{item.condition} {item.isActive ? null : <StatusBadge tone="n">Past</StatusBadge>}</div>
              <div className="cell-sub">{[item.diagnosedOn ? formatDate(item.diagnosedOn) : null, item.notes].filter(Boolean).join(' · ')}</div>
              {canManage ? <button type="button" className="btn small" onClick={() => run(() => services.careJourney.saveDiagnosis(residentId, { condition: item.condition, ...(item.diagnosedOn ? { diagnosedOn: item.diagnosedOn } : {}), ...(item.notes ? { notes: item.notes } : {}), isActive: !item.isActive }, item.id))}>{item.isActive ? 'Mark as past' : 'Mark as current'}</button> : null}
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <div className="row between"><h3 style={{ margin: 0 }}>Medication</h3>{canManage ? <button type="button" className="btn small" onClick={() => setPanel('medication')}>Add</button> : null}</div>
        <p className="muted small-text">A record of what is prescribed. Doses given are recorded on the medication chart.</p>
        {!journey.medications.length ? <p className="muted">None recorded.</p> : null}
        <ul className="timeline">
          {journey.medications.map((item) => (
            <li key={item.id} style={{ display: 'block' }}>
              <div className="cell-title">{item.name} {item.stoppedAt ? <StatusBadge tone="n">Stopped</StatusBadge> : null}</div>
              <div className="cell-sub">{[item.dose, item.route, item.frequency, item.reason].filter(Boolean).join(' · ')}</div>
              {item.stoppedAt ? <div className="cell-sub">Stopped {formatDate(item.stoppedAt)}: {item.stopReason}</div> : canManage ? <button type="button" className="btn small" onClick={() => setStopping(item)}>Stop</button> : null}
            </li>
          ))}
        </ul>
      </section>
      {panel || stopping ? (
        <SideSlider title={stopping ? `Stop ${stopping.name}` : panel === 'diagnosis' ? 'Add a diagnosis' : 'Add a medicine'} open onClose={close} footer={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" onClick={save}>Save</button></>}>
          {error ? <div className="alert r" role="alert">{error}</div> : null}
          {stopping ? <TextAreaField label="Why is it being stopped?" value={reason} onChange={setReason} rows={3} required /> : null}
          {panel === 'diagnosis' ? (
            <>
              <TextField label="Condition" value={diagnosis.condition} onChange={(condition) => setDiagnosis({ ...diagnosis, condition })} required />
              <TextField label="Date diagnosed" type="date" value={diagnosis.diagnosedOn} onChange={(diagnosedOn) => setDiagnosis({ ...diagnosis, diagnosedOn })} />
              <TextAreaField label="Notes" value={diagnosis.notes} onChange={(notes) => setDiagnosis({ ...diagnosis, notes })} rows={3} />
            </>
          ) : null}
          {panel === 'medication' ? (
            <>
              <TextField label="Medicine" value={medication.name} onChange={(name) => setMedication({ ...medication, name })} required />
              <TextField label="Dose" value={medication.dose} onChange={(dose) => setMedication({ ...medication, dose })} />
              <TextField label="Route" value={medication.route} onChange={(route) => setMedication({ ...medication, route })} suggestions={['By mouth', 'Topical', 'Inhaled', 'Injection']} />
              <TextField label="How often" value={medication.frequency} onChange={(frequency) => setMedication({ ...medication, frequency })} />
              <TextField label="What it is for" value={medication.reason} onChange={(reason) => setMedication({ ...medication, reason })} />
              <TextField label="Prescriber" value={medication.prescriber} onChange={(prescriber) => setMedication({ ...medication, prescriber })} />
              <TextField label="Start date" type="date" value={medication.startDate} onChange={(startDate) => setMedication({ ...medication, startDate })} />
            </>
          ) : null}
        </SideSlider>
      ) : null}
    </div>
  );
}
