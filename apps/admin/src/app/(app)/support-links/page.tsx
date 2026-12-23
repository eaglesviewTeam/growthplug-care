'use client';

import { useCallback, useEffect, useState } from 'react';
import { SUPPORT_RESOURCE_KINDS, SUPPORT_RESOURCE_KIND_LABELS, SUPPORT_RESOURCE_LIMITS, type SupportResourceKind, type SupportResourceView } from '@growthplug-care/shared-types';
import { CheckboxField, PageHeader, SelectField, SideSlider, StatusBadge, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../../lib/api';

interface ResourceForm {
  title: string;
  description: string;
  url: string;
  kind: SupportResourceKind;
  sortOrder: string;
  isPublished: boolean;
}

const EMPTY_FORM: ResourceForm = { title: '', description: '', url: '', kind: 'LINK', sortOrder: '0', isPublished: true };
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Try again.');
const isWebAddress = (value: string) => /^https?:\/\/\S+\.\S+/i.test(value.trim());

/** Critical links and documents every organisation can open from its Support page, such as the CQC's guide to the regulations. */
export default function SupportLinksPage() {
  const [items, setItems] = useState<SupportResourceView[] | null>(null);
  const [editing, setEditing] = useState<SupportResourceView | 'new' | null>(null);
  const [form, setForm] = useState<ResourceForm>(EMPTY_FORM);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { services.platformContent.admin.supportResources().then(setItems).catch((caught) => setError(messageOf(caught))); }, []);
  useEffect(load, [load]);

  function open(target: SupportResourceView | 'new') {
    setForm(target === 'new' ? { ...EMPTY_FORM, sortOrder: String((items?.length ?? 0) + 1) } : { title: target.title, description: target.description ?? '', url: target.url, kind: target.kind, sortOrder: String(target.sortOrder), isPublished: target.isPublished });
    setError('');
    setEditing(target);
  }

  async function save() {
    if (form.title.trim().length < 2) return setError('Give it a title.');
    if (!isWebAddress(form.url)) return setError('Enter a full web address starting with https://');
    const sortOrder = Number(form.sortOrder);
    if (!Number.isInteger(sortOrder) || sortOrder < 0) return setError('The order must be a whole number, 0 or more.');
    const input = { title: form.title.trim(), description: form.description.trim() || null, url: form.url.trim(), kind: form.kind, sortOrder, isPublished: form.isPublished };
    setBusy(true);
    try {
      if (editing === 'new') await services.platformContent.admin.createSupportResource(input);
      else if (editing) await services.platformContent.admin.updateSupportResource(editing.id, input);
      toast('Saved.');
      setEditing(null);
      load();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: SupportResourceView) {
    if (!window.confirm(`Remove “${item.title}” from the Support page?`)) return;
    try {
      await services.platformContent.admin.removeSupportResource(item.id);
      toast('Removed.');
      load();
    } catch (caught) {
      toast(messageOf(caught), 'error');
    }
  }

  return (
    <>
      <PageHeader title="Support links" subtitle="Critical links and documents shown to every organisation on its Support page, such as guidance that changes often." actions={<button type="button" className="btn primary" onClick={() => open('new')}>＋ Add a link</button>} />
      {error && !editing ? <div className="alert r" role="alert">{error}</div> : null}
      {!items ? <div className="skeleton" style={{ height: 120 }} aria-busy="true" /> : items.length ? (
        <ul className="plain-list stack">
          {items.map((item) => (
            <li key={item.id} className="card">
              <div className="row between" style={{ gap: '.6rem', flexWrap: 'wrap' }}>
                <div>
                  <strong>{item.title}</strong>{' '}
                  <StatusBadge tone="b">{SUPPORT_RESOURCE_KIND_LABELS[item.kind]}</StatusBadge>{' '}
                  <StatusBadge tone={item.isPublished ? 'g' : 'n'}>{item.isPublished ? 'Shown' : 'Hidden'}</StatusBadge>
                  <div className="cell-sub">Order {item.sortOrder} · <a href={item.url} target="_blank" rel="noopener noreferrer">{item.url}</a></div>
                </div>
                <div className="row" style={{ gap: '.4rem' }}>
                  <button type="button" className="btn small" onClick={() => open(item)}>Edit</button>
                  <button type="button" className="btn small danger" onClick={() => remove(item)}>Remove</button>
                </div>
              </div>
              {item.description ? <p style={{ marginBottom: 0 }}>{item.description}</p> : null}
            </li>
          ))}
        </ul>
      ) : <div className="card empty"><strong>No links yet</strong></div>}
      {editing ? (
        <SideSlider title={editing === 'new' ? 'Add a link' : 'Edit link'} open onClose={() => setEditing(null)} footer={<><button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
          {error ? <div className="alert r" role="alert">{error}</div> : null}
          <TextField label="Title" value={form.title} onChange={(title) => setForm({ ...form, title })} maxLength={SUPPORT_RESOURCE_LIMITS.titleMax} required />
          <TextField label="Web address" value={form.url} onChange={(url) => setForm({ ...form, url })} placeholder="https://" maxLength={SUPPORT_RESOURCE_LIMITS.urlMax} required hint="For a document, use the address of the file or the page it is on." />
          <TextAreaField label="What it is for" value={form.description} onChange={(description) => setForm({ ...form, description })} rows={3} hint="One or two plain sentences." />
          <div className="form-grid">
            <SelectField label="Kind" value={form.kind} onChange={(kind) => setForm({ ...form, kind: kind as SupportResourceKind })} options={SUPPORT_RESOURCE_KINDS.map((value) => ({ value, label: SUPPORT_RESOURCE_KIND_LABELS[value] }))} />
            <TextField label="Order" type="number" value={form.sortOrder} onChange={(sortOrder) => setForm({ ...form, sortOrder })} hint="Smaller numbers come first." />
          </div>
          <CheckboxField label="Show it on the Support page" checked={form.isPublished} onChange={(isPublished) => setForm({ ...form, isPublished })} />
        </SideSlider>
      ) : null}
    </>
  );
}
