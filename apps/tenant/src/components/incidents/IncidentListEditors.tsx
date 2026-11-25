'use client';

import type { IncidentExternalNotification, IncidentPerson, IncidentWitness } from '@growthplug-care/shared-types';
import { SelectField, TextAreaField, TextField } from '@growthplug-care/shared-ui';
import { INCIDENT_PERSON_TYPE_OPTIONS } from '../../constants/incidents';

interface EditorProps<Entry> {
  entries: Entry[];
  onChange: (entries: Entry[]) => void;
}

const replaceAt = <Entry,>(entries: Entry[], index: number, change: Partial<Entry>) => entries.map((entry, position) => (position === index ? { ...entry, ...change } : entry));
const removeAt = <Entry,>(entries: Entry[], index: number) => entries.filter((_, position) => position !== index);

function EditorFrame({ title, hint, addLabel, onAdd, children }: { title: string; hint: string; addLabel: string; onAdd: () => void; children: React.ReactNode }) {
  return (
    <fieldset className="stack" style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
      <legend><strong>{title}</strong></legend>
      <span className="hint">{hint}</span>
      {children}
      <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={onAdd}>＋ {addLabel}</button>
    </fieldset>
  );
}

function EntryCard({ label, onRemove, children }: { label: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <div className="card" style={{ padding: '.8rem' }}>
      <div className="row between"><strong className="small-text">{label}</strong><button type="button" className="btn small" onClick={onRemove}>Remove</button></div>
      {children}
    </div>
  );
}

export function PeopleEditor({ entries, onChange }: EditorProps<IncidentPerson>) {
  return (
    <EditorFrame title="People involved" hint="Use first names or initials for residents." addLabel="Add a person" onAdd={() => onChange([...entries, { name: '', role: '', type: 'RESIDENT' }])}>
      {entries.map((entry, index) => (
        <EntryCard key={index} label={`Person ${index + 1}`} onRemove={() => onChange(removeAt(entries, index))}>
          <div className="form-grid">
            <TextField label="Name" value={entry.name} onChange={(name) => onChange(replaceAt(entries, index, { name }))} maxLength={120} />
            <SelectField label="Who are they?" value={entry.type} onChange={(type) => onChange(replaceAt(entries, index, { type: type as IncidentPerson['type'] }))} options={INCIDENT_PERSON_TYPE_OPTIONS} />
          </div>
          <TextField label="Role or relationship" value={entry.role} onChange={(role) => onChange(replaceAt(entries, index, { role }))} maxLength={120} />
        </EntryCard>
      ))}
    </EditorFrame>
  );
}

export function WitnessEditor({ entries, onChange }: EditorProps<IncidentWitness>) {
  return (
    <EditorFrame title="Witnesses" hint="Anyone who saw what happened." addLabel="Add a witness" onAdd={() => onChange([...entries, { name: '', contact: '', statement: '' }])}>
      {entries.map((entry, index) => (
        <EntryCard key={index} label={`Witness ${index + 1}`} onRemove={() => onChange(removeAt(entries, index))}>
          <div className="form-grid">
            <TextField label="Name" value={entry.name} onChange={(name) => onChange(replaceAt(entries, index, { name }))} maxLength={120} />
            <TextField label="Contact details" value={entry.contact} onChange={(contact) => onChange(replaceAt(entries, index, { contact }))} maxLength={200} />
          </div>
          <TextAreaField label="What they saw" value={entry.statement} onChange={(statement) => onChange(replaceAt(entries, index, { statement }))} rows={2} maxLength={2000} />
        </EntryCard>
      ))}
    </EditorFrame>
  );
}

export function ExternalNotificationEditor({ entries, onChange }: EditorProps<IncidentExternalNotification>) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <EditorFrame title="Told to other organisations" hint="Such as the regulator, the local authority, the police or the family." addLabel="Add who was told" onAdd={() => onChange([...entries, { agency: '', notifiedAt: today, reference: '', body: '' }])}>
      {entries.map((entry, index) => (
        <EntryCard key={index} label={`Notification ${index + 1}`} onRemove={() => onChange(removeAt(entries, index))}>
          <div className="form-grid">
            <TextField label="Who was told" value={entry.agency} onChange={(agency) => onChange(replaceAt(entries, index, { agency }))} maxLength={160} />
            <TextField label="Date told" type="date" value={entry.notifiedAt.slice(0, 10)} onChange={(notifiedAt) => onChange(replaceAt(entries, index, { notifiedAt }))} />
          </div>
          <TextField label="Their reference (if any)" value={entry.reference} onChange={(reference) => onChange(replaceAt(entries, index, { reference }))} maxLength={120} />
          <TextAreaField label="What was said" value={entry.body} onChange={(body) => onChange(replaceAt(entries, index, { body }))} rows={2} maxLength={2000} />
        </EntryCard>
      ))}
    </EditorFrame>
  );
}
