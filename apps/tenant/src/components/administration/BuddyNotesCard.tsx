'use client';

import { useCallback, useEffect, useState } from 'react';
import { BUDDY_CONTACT_CHANNEL_LABELS, BUDDY_CONTACT_CHANNELS, type CareHomeBuddyNoteView } from '@growthplug-care/shared-types';
import { SelectField, TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import type { BuddyNoteForm } from '../../interfaces/care-home.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

const today = () => new Date().toISOString().slice(0, 10);

/** A log of what was sent to, or agreed with, the home's CQC inspection buddy, one line per contact. */
export function BuddyNotesCard({ careHomeId, canEdit }: { careHomeId: string; canEdit: boolean }) {
  const [notes, setNotes] = useState<CareHomeBuddyNoteView[] | null>(null);
  const [form, setForm] = useState<BuddyNoteForm>({ occurredOn: today(), channel: 'EMAIL', note: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof BuddyNoteForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  const load = useCallback(() => {
    services.careHomes.buddyNotes.list(careHomeId).then(setNotes).catch((caught) => setError(messageOf(caught)));
  }, [careHomeId]);
  useEffect(load, [load]);

  async function add() {
    if (form.note.trim().length < 2) return setError('Write what was sent or agreed.');
    setBusy(true);
    try {
      await services.careHomes.buddyNotes.add(careHomeId, { ...form, note: form.note.trim() });
      setForm({ occurredOn: today(), channel: form.channel, note: '' });
      setError('');
      load();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function remove(note: CareHomeBuddyNoteView) {
    try {
      await services.careHomes.buddyNotes.remove(careHomeId, note.id);
      toast('Note removed.');
      load();
    } catch (caught) {
      toast(messageOf(caught), 'error');
    }
  }

  return (
    <section className="card" aria-labelledby="buddy-notes-title" style={{ marginTop: '1rem' }}>
      <h2 id="buddy-notes-title" style={{ marginTop: 0, fontSize: '1.1rem' }}>Correspondence with the inspection buddy</h2>
      <p className="muted small-text" style={{ marginTop: 0 }}>Keep a line for each time you send something to, or speak with, this person, so there is a record.</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {canEdit ? (
        <>
          <div className="form-grid">
            <TextField label="Date" type="date" value={form.occurredOn} onChange={set('occurredOn')} />
            <SelectField label="How" value={form.channel} onChange={set('channel')} options={BUDDY_CONTACT_CHANNELS.map((value) => ({ value, label: BUDDY_CONTACT_CHANNEL_LABELS[value] }))} />
          </div>
          <TextAreaField label="What was sent or agreed" value={form.note} onChange={set('note')} rows={2} />
          <button type="button" className="btn primary" style={{ minHeight: 44 }} onClick={add} disabled={busy}>{busy ? 'Saving…' : 'Add to the log'}</button>
        </>
      ) : null}
      {!notes ? <div className="skeleton" style={{ height: 60, marginTop: '.8rem' }} /> : notes.length ? (
        <ul className="timeline" style={{ marginTop: '1rem' }}>
          {notes.map((note) => (
            <li key={note.id}>
              <time>{formatDate(note.occurredOn)}</time>
              <div>
                <strong>{BUDDY_CONTACT_CHANNEL_LABELS[note.channel]}</strong> <span className="cell-sub">added by {note.authorName}</span>
                <div style={{ whiteSpace: 'pre-wrap' }}>{note.note}</div>
                {canEdit ? <button type="button" className="btn small" onClick={() => remove(note)}>Remove</button> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="muted" style={{ marginBottom: 0 }}>Nothing logged yet.</p>}
    </section>
  );
}
