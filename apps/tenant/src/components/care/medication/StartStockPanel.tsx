'use client';

import { useEffect, useState } from 'react';
import { CONTROLLED_DRUG_NOTE } from '@growthplug-care/shared-types';
import type { MedicationRegisterRow } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import type { StartStockPanelProps } from '../../../interfaces/medication-oversight.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

/** Start keeping stock for a medicine, with the first count. */
export function StartStockPanel({ careHomeId, onClose, onSaved }: StartStockPanelProps) {
  const [medicines, setMedicines] = useState<MedicationRegisterRow[]>([]);
  const [medicationId, setMedicationId] = useState('');
  const [isControlled, setIsControlled] = useState(false);
  const [unit, setUnit] = useState('tablets');
  const [openingQuantity, setOpeningQuantity] = useState('');
  const [reorderLevel, setReorderLevel] = useState('');
  const [witnesses, setWitnesses] = useState<{ id: string; name: string }[]>([]);
  const [witnessUserId, setWitnessUserId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.careJourney.medicationList({ state: 'current', limit: 100, ...(careHomeId ? { careHomeId } : {}) }).then((result) => setMedicines(result.data)).catch(() => setMedicines([]));
  }, [careHomeId]);
  const chosen = medicines.find((row) => row.id === medicationId);
  useEffect(() => {
    if (isControlled && chosen) services.careMedication.witnesses(chosen.careHomeId).then(setWitnesses).catch(() => setWitnesses([]));
  }, [isControlled, chosen]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await services.careMedication.startStock({ medicationId, isControlled, unit, openingQuantity: openingQuantity === '' ? undefined : Number(openingQuantity), reorderLevel: reorderLevel === '' ? undefined : Number(reorderLevel), witnessUserId: witnessUserId || undefined });
      toast('Stock started.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Start keeping stock" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !medicationId}>{busy ? 'Saving…' : 'Save'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="stack">
        <SelectField label="Medicine" value={medicationId} onChange={setMedicationId} options={medicines.map((row) => ({ value: row.id, label: `${row.name} · ${row.residentName}` }))} placeholder="Choose a medicine" required />
        <CheckboxField label="This is a controlled drug" checked={isControlled} onChange={setIsControlled} />
        {isControlled ? <p className="muted small-text">{CONTROLLED_DRUG_NOTE}</p> : null}
        <TextField label="Counted in" value={unit} onChange={setUnit} hint="For example tablets, ml or patches." />
        <TextField label="How many are in stock now" type="number" value={openingQuantity} onChange={setOpeningQuantity} />
        <TextField label="Tell me when it falls to" type="number" value={reorderLevel} onChange={setReorderLevel} hint="Optional. It is flagged as low at or below this number." />
        {isControlled && openingQuantity !== '' && Number(openingQuantity) > 0 ? <SelectField label="Counted with" value={witnessUserId} onChange={setWitnessUserId} options={witnesses.map((person) => ({ value: person.id, label: person.name }))} placeholder="Choose who checked the count" required /> : null}
      </div>
    </SideSlider>
  );
}
