'use client';

import { useCallback, useEffect, useState } from 'react';
import { ANNOUNCEMENT_CATEGORIES, ANNOUNCEMENT_CATEGORY_LABELS, ANNOUNCEMENT_LIMITS, type AnnouncementCategory, type AnnouncementView } from '@growthplug-care/shared-types';
import { CheckboxField, PageHeader, SelectField, SideSlider, StatusBadge, TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import { services } from '../../../lib/api';

interface AnnouncementForm {
  title: string;
  body: string;
  category: AnnouncementCategory;
  isPublished: boolean;
}

const EMPTY_FORM: AnnouncementForm = { title: '', body: '', category: 'NEW_FEATURE', isPublished: true };
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Try again.');

/** Write "What's new" entries once; every organisation sees them under What's new. */
export default function WhatsNewAdminPage() {
  const [entries, setEntries] = useState<AnnouncementView[] | null>(null);
  const [editing, setEditing] = useState<AnnouncementView | 'new' | null>(null);
  const [form, setForm] = useState<AnnouncementForm>(EMPTY_FORM);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { services.platformContent.admin.announcements().then(setEntries).catch((caught) => setError(messageOf(caught))); }, []);
  useEffect(load, [load]);

  function open(target: AnnouncementView | 'new') {
    setForm(target === 'new' ? EMPTY_FORM : { title: target.title, body: target.body, category: target.category, isPublished: !!target.publishedAt });
    setError('');
    setEditing(target);
  }

  async function save() {
    if (form.title.trim().length < ANNOUNCEMENT_LIMITS.titleMin) return setError('Give it a short title.');
    if (form.body.trim().length < ANNOUNCEMENT_LIMITS.bodyMin) return setError('Say what is new.');
    setBusy(true);
    try {
      if (editing === 'new') await services.platformContent.admin.createAnnouncement(form);
      else if (editing) await services.platformContent.admin.updateAnnouncement(editing.id, form);
      toast(form.isPublished ? 'Saved. Everyone can see it now.' : 'Saved as a draft.');
      setEditing(null);
      load();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function remove(entry: AnnouncementView) {
    if (!window.confirm(`Remove “${entry.title}”? Organisations will no longer see it.`)) return;
    try {
      await services.platformContent.admin.removeAnnouncement(entry.id);
      toast('Removed.');
      load();
    } catch (caught) {
      toast(messageOf(caught), 'error');
    }
  }

  return (
    <>
      <PageHeader title="What’s new" subtitle="Tell every organisation about new features and changes. Published entries appear under What’s new, with a dot for anyone who has not read them." actions={<button type="button" className="btn primary" onClick={() => open('new')}>＋ New entry</button>} />
      {error && !editing ? <div className="alert r" role="alert">{error}</div> : null}
      {!entries ? <div className="skeleton" style={{ height: 120 }} aria-busy="true" /> : entries.length ? (
        <ul className="plain-list stack">
          {entries.map((entry) => (
            <li key={entry.id} className="card">
              <div className="row between" style={{ gap: '.6rem', flexWrap: 'wrap' }}>
                <div>
                  <strong>{entry.title}</strong>{' '}
                  <StatusBadge tone="b">{ANNOUNCEMENT_CATEGORY_LABELS[entry.category]}</StatusBadge>{' '}
                  <StatusBadge tone={entry.publishedAt ? 'g' : 'n'}>{entry.publishedAt ? `Published ${formatDate(entry.publishedAt)}` : 'Draft'}</StatusBadge>
                </div>
                <div className="row" style={{ gap: '.4rem' }}>
                  <button type="button" className="btn small" onClick={() => open(entry)}>Edit</button>
                  <button type="button" className="btn small danger" onClick={() => remove(entry)}>Remove</button>
                </div>
              </div>
              <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{entry.body}</p>
            </li>
          ))}
        </ul>
      ) : <div className="card empty"><strong>Nothing written yet</strong><p>Add the first entry to tell organisations what is new.</p></div>}
      {editing ? (
        <SideSlider title={editing === 'new' ? 'New entry' : 'Edit entry'} open onClose={() => setEditing(null)} footer={<><button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
          {error ? <div className="alert r" role="alert">{error}</div> : null}
          <TextField label="Title" value={form.title} onChange={(title) => setForm({ ...form, title })} maxLength={ANNOUNCEMENT_LIMITS.titleMax} required />
          <SelectField label="Kind" value={form.category} onChange={(category) => setForm({ ...form, category: category as AnnouncementCategory })} options={ANNOUNCEMENT_CATEGORIES.map((value) => ({ value, label: ANNOUNCEMENT_CATEGORY_LABELS[value] }))} />
          <TextAreaField label="What is new" value={form.body} onChange={(body) => setForm({ ...form, body })} rows={8} hint="Plain words, as you would tell a care home manager. Up to 4,000 characters." />
          <CheckboxField label="Show it to everyone now" checked={form.isPublished} onChange={(isPublished) => setForm({ ...form, isPublished })} />
        </SideSlider>
      ) : null}
    </>
  );
}
