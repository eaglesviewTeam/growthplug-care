'use client';

import { useRef, useState } from 'react';
import { TextField, formatFileSize } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import type { StagedAttachments } from '../../interfaces/attachments.interface';
import { EvidencePickerDialog } from './EvidencePickerDialog';

/** Choose files, Evidence Management files and links before the record exists; they are saved together with it. */
export function StagedAttachmentsField({ label, value, onChange, careHomeId }: { label: string; value: StagedAttachments; onChange: (next: StagedAttachments) => void; careHomeId?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [picking, setPicking] = useState(false);
  const [link, setLink] = useState({ title: '', url: '' });
  const [adding, setAdding] = useState(false);

  const addLink = () => {
    if (!link.title.trim() || !/^https?:\/\//.test(link.url)) return;
    onChange({ ...value, urls: [...value.urls, { title: link.title.trim(), url: link.url.trim() }] });
    setLink({ title: '', url: '' });
    setAdding(false);
  };

  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap' }}>
        <input ref={input} type="file" accept={ACCEPTED_FILE_TYPES} hidden aria-label="Upload a file" onChange={(event) => { const file = event.target.files?.[0]; if (file) onChange({ ...value, uploads: [...value.uploads, file] }); if (input.current) input.current.value = ''; }} />
        <button type="button" className="btn small" onClick={() => input.current?.click()}>⬆ Upload file</button>
        <button type="button" className="btn small" onClick={() => setPicking(true)}>Connect to Evidence Management</button>
        <button type="button" className="btn small" onClick={() => setAdding(true)}>＋ Add link</button>
      </div>
      {adding ? (
        <div className="row" style={{ alignItems: 'flex-end', gap: '.5rem', flexWrap: 'wrap', marginTop: '.5rem' }}>
          <TextField label="Name" value={link.title} onChange={(title) => setLink({ ...link, title })} />
          <TextField label="Address" value={link.url} onChange={(url) => setLink({ ...link, url })} placeholder="https://" />
          <button type="button" className="btn small primary" onClick={addLink}>Add</button>
        </div>
      ) : null}
      <ul className="plain-list" style={{ marginTop: '.5rem' }}>
        {value.uploads.map((file, index) => <li key={`u${index}`} className="row between"><span>{file.name} <span className="cell-sub">{formatFileSize(file.size)} · will be uploaded</span></span><button type="button" className="btn small ghost" onClick={() => onChange({ ...value, uploads: value.uploads.filter((_, at) => at !== index) })}>Remove</button></li>)}
        {value.connected.map((file) => <li key={file.id} className="row between"><span>{file.title} <span className="cell-sub">from Evidence Management</span></span><button type="button" className="btn small ghost" onClick={() => onChange({ ...value, connected: value.connected.filter((entry) => entry.id !== file.id) })}>Remove</button></li>)}
        {value.urls.map((entry, index) => <li key={`l${index}`} className="row between"><span>{entry.title} <span className="cell-sub">{entry.url}</span></span><button type="button" className="btn small ghost" onClick={() => onChange({ ...value, urls: value.urls.filter((_, at) => at !== index) })}>Remove</button></li>)}
      </ul>
      <EvidencePickerDialog open={picking} careHomeId={careHomeId} excludeIds={value.connected.map((file) => file.id)} onClose={() => setPicking(false)} onPick={(files) => onChange({ ...value, connected: [...value.connected, ...files] })} />
    </div>
  );
}
