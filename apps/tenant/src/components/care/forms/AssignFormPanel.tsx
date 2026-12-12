'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { CheckboxField, SelectField, SideSlider, TextField, formatDateTime, toast, type SelectOption } from '@growthplug-care/shared-ui';
import type { CareFormAssignmentHistoryEntry } from '@growthplug-care/shared-types';
import { ASSIGNMENT_SCOPE_OPTIONS, FREQUENCY_OPTIONS } from '../../../constants/care-form-assignments';
import type { AssignFormPanelProps } from '../../../interfaces/care-form.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

/** Assigns a form to everyone, or to one resident or person, with how often and for how long. Changing one shows its history. */
export function AssignFormPanel({ audience, assignment, careHomeId, onClose, onSaved }: AssignFormPanelProps) {
  const [forms, setForms] = useState<SelectOption[]>([]);
  const [people, setPeople] = useState<SelectOption[]>([]);
  const [formKey, setFormKey] = useState(assignment?.formKey ?? '');
  const [scope, setScope] = useState(assignment?.overridesEveryone ? 'ONE' : 'EVERYONE');
  const [personId, setPersonId] = useState(assignment?.residentId ?? assignment?.staffUserId ?? '');
  const [frequency, setFrequency] = useState<string>(assignment?.frequency ?? 'WEEKLY');
  const [startsOn, setStartsOn] = useState(assignment?.startsOn ?? '');
  const [endsOn, setEndsOn] = useState(assignment?.endsOn ?? '');
  const [active, setActive] = useState(assignment?.isActive ?? true);
  const [history, setHistory] = useState<CareFormAssignmentHistoryEntry[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (assignment) {
      services.careForms.assignments.history(assignment.id).then(setHistory).catch(() => undefined);
      return;
    }
    services.careForms.list({ ...OPTIONS_QUERY, status: 'PUBLISHED', ...(careHomeId ? { careHomeId } : {}) }).then((result) => setForms(result.data.filter((row) => (row.applicability === 'STAFF') === (audience === 'STAFF')).map((row) => ({ value: row.key, label: row.name })))).catch(() => undefined);
  }, [assignment, careHomeId, audience]);

  useEffect(() => {
    if (assignment || scope !== 'ONE') return;
    const load = audience === 'RESIDENT'
      ? services.care.residents({ ...OPTIONS_QUERY, ...(careHomeId ? { careHomeId } : {}) }).then((result) => result.data.map((row) => ({ value: row.id, label: row.name })))
      : services.users.list(OPTIONS_QUERY).then((result) => result.data.filter((row) => row.accountStatus !== 'DEACTIVATED').map((row) => ({ value: row.id, label: row.displayName })));
    load.then(setPeople).catch(() => setPeople([]));
  }, [assignment, scope, audience, careHomeId]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      if (assignment) {
        await services.careForms.assignments.update(assignment.id, { frequency, startsOn: startsOn || null, endsOn: endsOn || null, isActive: active });
      } else {
        await services.careForms.assignments.create({
          formKey, audience, frequency, ...(careHomeId ? { careHomeId } : {}), ...(startsOn ? { startsOn } : {}), ...(endsOn ? { endsOn } : {}),
          ...(scope === 'ONE' ? (audience === 'RESIDENT' ? { residentId: personId } : { staffUserId: personId }) : {}),
        });
      }
      toast('Saved.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  }

  const ready = assignment ? true : !!formKey && (scope === 'EVERYONE' || !!personId);
  return (
    <SideSlider title={assignment ? `${assignment.formName}` : 'Assign a form'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !ready}>{busy ? 'Saving…' : 'Save'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {assignment ? (
        <p className="muted">{assignment.residentName ?? assignment.staffName ?? (audience === 'RESIDENT' ? 'Every resident' : 'All staff')}{assignment.careHomeName ? ` · ${assignment.careHomeName}` : ''}</p>
      ) : (
        <>
          <SelectField label="Form" value={formKey} onChange={setFormKey} options={forms} placeholder="Choose a form" required />
          <SelectField label="Who is it for?" value={scope} onChange={setScope} options={ASSIGNMENT_SCOPE_OPTIONS[audience]} />
          {scope === 'ONE' ? <SelectField label={audience === 'RESIDENT' ? 'Resident' : 'Staff member'} value={personId} onChange={setPersonId} options={people} placeholder="Choose one" required /> : null}
        </>
      )}
      <SelectField label="How often?" value={frequency} onChange={setFrequency} options={FREQUENCY_OPTIONS} />
      <div className="form-grid">
        <TextField label="From (optional)" type="date" value={startsOn} onChange={setStartsOn} />
        <TextField label="Until (optional)" type="date" value={endsOn} onChange={setEndsOn} />
      </div>
      <p className="muted small-text">Leave the dates empty for it to apply from now on, with no end.</p>
      {assignment ? <CheckboxField label="In use" checked={active} onChange={setActive} /> : null}
      {assignment ? (
        <>
          <h4>History of changes</h4>
          {history.length ? <ul className="timeline">{history.map((entry, index) => <li key={index}><time>{formatDateTime(entry.at)}</time><div>{entry.action}{entry.byName ? ` · ${entry.byName}` : ''}</div></li>)}</ul> : <p className="muted small-text">No changes recorded.</p>}
        </>
      ) : null}
    </SideSlider>
  );
}
