'use client';

import { TextField } from '@growthplug-care/shared-ui';
import { emptyContactRow, type ContactFormRow } from '../../interfaces/continuity.interface';

interface ContactsEditorProps {
  rows: ContactFormRow[];
  onChange: (rows: ContactFormRow[]) => void;
  errors?: Record<string, string>;
}

/** The people to ring, most urgent first. The order here is the order shown in an emergency. */
export function ContactsEditor({ rows, onChange, errors = {} }: ContactsEditorProps) {
  const set = (index: number, key: keyof ContactFormRow) => (value: string) => onChange(rows.map((row, position) => (position === index ? { ...row, [key]: value } : row)));
  const move = (index: number, by: -1 | 1) => {
    const target = index + by;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="stack" style={{ gap: '.8rem' }}>
      {!rows.length ? <p className="muted small-text" style={{ margin: 0 }}>No contacts yet. Add the people who must be called first.</p> : null}
      {rows.map((row, index) => (
        <fieldset key={index} className="card" style={{ margin: 0 }}>
          <legend className="small-text muted">{index + 1}. {index === 0 ? 'Ring first' : 'Then'}</legend>
          <div className="form-grid">
            <TextField label="Name" value={row.name} onChange={set(index, 'name')} error={errors[`name${index}`]} autoComplete="off" />
            <TextField label="Phone" type="tel" value={row.phone} onChange={set(index, 'phone')} error={errors[`phone${index}`]} autoComplete="off" />
          </div>
          <div className="form-grid">
            <TextField label="Who they are" value={row.role} onChange={set(index, 'role')} placeholder="e.g. On-call manager" />
            <TextField label="Email (optional)" type="email" value={row.email} onChange={set(index, 'email')} autoComplete="off" />
          </div>
          <div className="row">
            <button type="button" className="btn small" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${row.name || 'contact'} up`}>↑ Move up</button>
            <button type="button" className="btn small" onClick={() => move(index, 1)} disabled={index === rows.length - 1} aria-label={`Move ${row.name || 'contact'} down`}>↓ Move down</button>
            <button type="button" className="btn small danger" onClick={() => onChange(rows.filter((_, position) => position !== index))}>Remove</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn" onClick={() => onChange([...rows, emptyContactRow()])}>＋ Add a contact</button>
    </div>
  );
}

/** Finds the first problem in a contact list, or null when it is fine to save. */
export function validateContacts(rows: ContactFormRow[]): Record<string, string> {
  const errors: Record<string, string> = {};
  rows.forEach((row, index) => {
    if (row.name.trim().length < 2) errors[`name${index}`] = 'Enter a name.';
    if (row.phone.trim().length < 3) errors[`phone${index}`] = 'Enter a phone number.';
  });
  return errors;
}

export const contactPayload = (rows: ContactFormRow[]) =>
  rows.map((row, index) => ({ name: row.name.trim(), phone: row.phone.trim(), role: row.role.trim() || undefined, email: row.email.trim() || undefined, priority: index + 1 }));
