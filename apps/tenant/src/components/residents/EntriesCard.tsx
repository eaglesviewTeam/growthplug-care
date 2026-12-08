'use client';

import { useState } from 'react';
import type { ResidentDetail, ResidentEntryView } from '@growthplug-care/shared-types';
import { CheckboxField, Paginator, SelectField, SideSlider, TextAreaField, formatDateTime, toast, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { ENTRY_CATEGORY_OPTIONS } from '../../constants/residents';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

function EntryPanel({ residentId, onClose, onSaved }: { residentId: string; onClose: () => void; onSaved: () => void }) {
  const [category, setCategory] = useState('General');
  const [body, setBody] = useState('');
  const [confidential, setConfidential] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (body.trim().length < 3) return toast('Write the entry first.', 'error');
    setBusy(true);
    try {
      await services.residents.addEntry(residentId, { category, body: body.trim(), isConfidential: confidential });
      toast('Entry added.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Add an entry" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Add entry'}</button></>}>
      <p className="muted small-text" style={{ marginTop: 0 }}>Entries are dated and cannot be changed or deleted afterwards, so check what you write.</p>
      <SelectField label="Kind of entry" value={category} onChange={setCategory} options={ENTRY_CATEGORY_OPTIONS} />
      <TextAreaField label="What do you want to record?" value={body} onChange={setBody} rows={6} required />
      <CheckboxField label="Confidential: only people who can edit this record will see it" checked={confidential} onChange={setConfidential} />
    </SideSlider>
  );
}

/** Dated notes about the resident. They are added, never edited. */
export function EntriesCard({ resident }: { resident: ResidentDetail }) {
  const [category, setCategory] = useState('');
  const [adding, setAdding] = useState(false);
  const list = usePaginatedList<ResidentEntryView>((query) => services.residents.entries(resident.id, query), { category });

  return (
    <div className="card">
      <div className="row between" style={{ flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0 }}>Record entries</h3>
        <div className="row">
          <Select aria-label="Kind of entry" value={category} onChange={(event) => setCategory(event.target.value)} style={{ width: 'auto' }}>
            <option value="">All kinds</option>
            {ENTRY_CATEGORY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
          {resident.permissions.canEdit ? <button type="button" className="btn small" onClick={() => setAdding(true)}>＋ Add an entry</button> : null}
        </div>
      </div>
      {list.error ? <div className="alert r" role="alert">{list.error}</div> : null}
      {!list.loading && !list.rows.length ? <p className="muted" style={{ marginBottom: 0 }}>Nothing recorded yet.</p> : null}
      <ul className="timeline">
        {list.rows.map((entry) => (
          <li key={entry.id}>
            <time>{formatDateTime(entry.occurredAt)}</time>
            <div>
              <strong>{entry.category}</strong>{entry.isConfidential ? <span className="badge n" style={{ marginLeft: '.5rem' }}>Confidential</span> : null}
              <div style={{ whiteSpace: 'pre-wrap' }}>{entry.body}</div>
              <div className="cell-sub">Written by {entry.authorName}</div>
            </div>
          </li>
        ))}
      </ul>
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {adding ? <EntryPanel residentId={resident.id} onClose={() => setAdding(false)} onSaved={list.reload} /> : null}
    </div>
  );
}
