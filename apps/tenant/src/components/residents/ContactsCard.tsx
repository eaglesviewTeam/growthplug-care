'use client';

import { useState } from 'react';
import type { ResidentContactView, ResidentDetail } from '@growthplug-care/shared-types';
import { CheckboxField, ConfirmDialog, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { ATTORNEY_OPTIONS, EMPTY_CONTACT_FORM } from '../../constants/residents';
import type { ContactForm } from '../../interfaces/resident.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

function ContactPanel({ residentId, contact, onClose, onSaved }: { residentId: string; contact?: ResidentContactView; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<ContactForm>(contact ? { name: contact.name, relationship: contact.relationship ?? '', phone: contact.phone ?? '', email: contact.email ?? '', isNextOfKin: contact.isNextOfKin, isEmergencyContact: contact.isEmergencyContact, hasLastingPowerOfAttorney: contact.hasLastingPowerOfAttorney, powerOfAttorneyType: contact.powerOfAttorneyType ?? '', notes: contact.notes ?? '' } : EMPTY_CONTACT_FORM);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof ContactForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const flag = (key: 'isNextOfKin' | 'isEmergencyContact' | 'hasLastingPowerOfAttorney') => (value: boolean) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (!form.name.trim()) return toast('Enter their name.', 'error');
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) return toast('Enter a valid email address.', 'error');
    const body = { ...form, name: form.name.trim(), email: form.email.trim() || undefined, powerOfAttorneyType: form.hasLastingPowerOfAttorney ? form.powerOfAttorneyType || undefined : undefined };
    setBusy(true);
    try {
      if (contact) await services.residents.updateContact(residentId, contact.id, body);
      else await services.residents.addContact(residentId, body);
      toast('Contact saved.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={contact ? 'Edit contact' : 'Add a contact'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save contact'}</button></>}>
      <TextField label="Name" value={form.name} onChange={set('name')} required autoComplete="off" />
      <TextField label="Relationship" value={form.relationship} onChange={set('relationship')} placeholder="e.g. Daughter" />
      <div className="form-grid">
        <TextField label="Phone" value={form.phone} onChange={set('phone')} autoComplete="off" />
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} autoComplete="off" />
      </div>
      <CheckboxField label="Next of kin" checked={form.isNextOfKin} onChange={flag('isNextOfKin')} />
      <CheckboxField label="Call in an emergency" checked={form.isEmergencyContact} onChange={flag('isEmergencyContact')} />
      <CheckboxField label="Has a lasting power of attorney" checked={form.hasLastingPowerOfAttorney} onChange={flag('hasLastingPowerOfAttorney')} />
      {form.hasLastingPowerOfAttorney ? <SelectField label="Kind of power of attorney" value={form.powerOfAttorneyType} onChange={set('powerOfAttorneyType')} options={ATTORNEY_OPTIONS} placeholder="Not recorded" /> : null}
      <TextAreaField label="Notes" value={form.notes} onChange={set('notes')} rows={2} />
    </SideSlider>
  );
}

/** Next of kin, emergency contacts and who holds a power of attorney. */
export function ContactsCard({ resident, onChanged }: { resident: ResidentDetail; onChanged: () => void }) {
  const [editing, setEditing] = useState<ResidentContactView | 'new' | null>(null);
  const [removing, setRemoving] = useState<ResidentContactView | null>(null);
  const canEdit = resident.permissions.canEdit;

  async function remove() {
    if (!removing) return;
    try {
      await services.residents.removeContact(resident.id, removing.id);
      toast('Contact removed.');
      setRemoving(null);
      onChanged();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  return (
    <div className="card" id="family-and-contacts">
      <div className="row between"><h3 style={{ margin: 0 }}>Family and contacts</h3>{canEdit ? <button type="button" className="btn small" onClick={() => setEditing('new')}>＋ Add a contact</button> : null}</div>
      {!resident.contacts.length ? <p className="muted" style={{ marginBottom: 0 }}>No contacts yet. Add at least a next of kin and someone to call in an emergency.</p> : null}
      <ul className="timeline">
        {resident.contacts.map((contact) => (
          <li key={contact.id}>
            <div>
              <strong>{contact.name}</strong>{contact.relationship ? ` · ${contact.relationship}` : ''}
              <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap', margin: '.25rem 0' }}>
                {contact.isNextOfKin ? <span className="badge b">Next of kin</span> : null}
                {contact.isEmergencyContact ? <span className="badge g">Emergency contact</span> : null}
                {contact.hasLastingPowerOfAttorney ? <span className="badge n">Power of attorney{contact.powerOfAttorneyType ? `: ${contact.powerOfAttorneyType}` : ''}</span> : null}
              </div>
              <div className="cell-sub">{[contact.phone, contact.email].filter(Boolean).join(' · ') || 'No phone or email recorded'}</div>
              {contact.notes ? <div className="cell-sub">{contact.notes}</div> : null}
              {canEdit ? <div className="row" style={{ marginTop: '.4rem' }}><button type="button" className="btn small" onClick={() => setEditing(contact)}>Edit</button><button type="button" className="btn small" onClick={() => setRemoving(contact)}>Remove</button></div> : null}
            </div>
          </li>
        ))}
      </ul>
      {editing ? <ContactPanel residentId={resident.id} contact={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={onChanged} /> : null}
      <ConfirmDialog open={!!removing} title="Remove this contact?" message={removing ? `${removing.name} will no longer be listed for this resident.` : ''} confirmLabel="Remove" danger onConfirm={remove} onCancel={() => setRemoving(null)} />
    </div>
  );
}
