'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AttachmentsView } from '@growthplug-care/shared-types';
import { ConfirmDialog, ModalDialog, TextField, formatDate, formatFileSize, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import { services } from '../../lib/api';
import { downloadEvidence } from '../../lib/download';
import { messageOf } from '../../lib/validation';
import { EvidencePickerDialog } from './EvidencePickerDialog';

interface AttachmentsPanelProps {
  entityType: string;
  entityId: string;
  careHomeId?: string;
  title?: string;
  canEdit: boolean;
}

/**
 * Everything that backs up a record: files uploaded straight to it, files connected from Evidence Management, and web
 * links. Used on inspection outcomes, actions, risks and audits so they all behave the same way.
 */
export function AttachmentsPanel({ entityType, entityId, careHomeId, title = 'Evidence and files', canEdit }: AttachmentsPanelProps) {
  const input = useRef<HTMLInputElement>(null);
  const target = { entityType, entityId };
  const [view, setView] = useState<AttachmentsView>({ files: [], urls: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [addingUrl, setAddingUrl] = useState(false);
  const [urlForm, setUrlForm] = useState({ title: '', url: '' });
  const [removing, setRemoving] = useState<{ kind: 'file' | 'url'; id: string; how?: 'UPLOADED' | 'LINKED' } | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    services.followUp.attachments({ entityType, entityId }).then(setView).catch((error) => toast(messageOf(error), 'error')).finally(() => setLoading(false));
  }, [entityType, entityId]);
  useEffect(load, [load]);

  async function upload(file: File) {
    const form = new FormData();
    form.append('title', file.name.replace(/\.[^.]+$/, '').slice(0, 150) || 'Evidence');
    form.append('linkedEntityType', entityType);
    form.append('linkedEntityId', entityId);
    if (careHomeId) form.append('careHomeId', careHomeId);
    form.append('file', file);
    setBusy(true);
    try { await services.evidence.upload(form); toast('File added.'); load(); } catch (error) { toast(messageOf(error), 'error'); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  }

  async function saveUrl() {
    if (!urlForm.title.trim() || !/^https?:\/\//.test(urlForm.url)) return toast('Give the link a name and start the address with https://', 'error');
    try { await services.followUp.addUrl(target, urlForm.title.trim(), urlForm.url.trim()); setAddingUrl(false); setUrlForm({ title: '', url: '' }); load(); } catch (error) { toast(messageOf(error), 'error'); }
  }

  async function confirmRemove() {
    if (!removing) return;
    try {
      if (removing.kind === 'url') await services.followUp.removeUrl(removing.id);
      else if (removing.how === 'LINKED') await services.followUp.unlinkFile(target, removing.id);
      else await services.evidence.remove(removing.id);
      load();
    } catch (error) { toast(messageOf(error), 'error'); } finally { setRemoving(null); }
  }

  return (
    <section className="card" aria-label={title}>
      <div className="row between" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
        <h3 style={{ margin: 0 }}>{title}</h3>
        {canEdit ? (
          <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap' }}>
            <input ref={input} type="file" accept={ACCEPTED_FILE_TYPES} hidden aria-label="Upload a file" onChange={(event) => event.target.files?.[0] && void upload(event.target.files[0])} />
            <button type="button" className="btn small" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : '⬆ Upload file'}</button>
            <button type="button" className="btn small" onClick={() => setPicking(true)}>Connect to Evidence Management</button>
            <button type="button" className="btn small" onClick={() => setAddingUrl(true)}>＋ Add link</button>
          </div>
        ) : null}
      </div>
      {loading && !view.files.length && !view.urls.length ? <div className="skeleton" style={{ height: 44, marginTop: '.6rem' }} /> : !view.files.length && !view.urls.length ? <p className="muted small-text" style={{ margin: '.6rem 0 0' }}>Nothing attached yet.</p> : (
        <ul className="timeline">
          {view.files.map((file) => (
            <li key={file.id}>
              <div className="grow">
                <Link href={`/compliance/cqc/evidence/?evidenceId=${file.id}`} title="View in Evidence Management"><strong>{file.title}</strong></Link>
                <div className="cell-sub">{file.fileName} · {formatFileSize(file.sizeBytes)} · {file.attachedHow === 'LINKED' ? 'connected from Evidence Management' : 'uploaded here'} · {formatDate(file.createdAt)}</div>
              </div>
              <div className="row">
                <Link href={`/compliance/cqc/evidence/?evidenceId=${file.id}`} className="btn small">View in Evidence Management</Link>
                <button type="button" className="btn small" onClick={() => downloadEvidence(file.id, file.fileName).catch((error) => toast(messageOf(error), 'error'))}>Download</button>
                {canEdit ? <button type="button" className="btn small" onClick={() => setRemoving({ kind: 'file', id: file.id, how: file.attachedHow })}>{file.attachedHow === 'LINKED' ? 'Disconnect' : 'Remove'}</button> : null}
              </div>
            </li>
          ))}
          {view.urls.map((link) => (
            <li key={link.id}>
              <div className="grow"><strong>{link.title}</strong><div className="cell-sub"><a href={link.url} target="_blank" rel="noopener noreferrer">{link.url}</a> · added {formatDate(link.createdAt)}</div></div>
              {canEdit ? <button type="button" className="btn small" onClick={() => setRemoving({ kind: 'url', id: link.id })}>Remove</button> : null}
            </li>
          ))}
        </ul>
      )}
      <EvidencePickerDialog open={picking} careHomeId={careHomeId} excludeIds={view.files.map((file) => file.id)} onClose={() => setPicking(false)} onPick={async (files) => { await services.followUp.linkFiles(target, files.map((file) => file.id)); toast('Files connected.'); load(); }} />
      <ModalDialog open={addingUrl} title="Add a link" onClose={() => setAddingUrl(false)} footer={<><button type="button" className="btn" onClick={() => setAddingUrl(false)}>Cancel</button><button type="button" className="btn primary" onClick={saveUrl}>Add link</button></>}>
        <TextField label="Name" value={urlForm.title} onChange={(value) => setUrlForm((current) => ({ ...current, title: value }))} required />
        <TextField label="Address" value={urlForm.url} onChange={(value) => setUrlForm((current) => ({ ...current, url: value }))} placeholder="https://" required />
      </ModalDialog>
      <ConfirmDialog open={!!removing} title={removing?.how === 'LINKED' ? 'Disconnect this file?' : 'Remove this?'} message={removing?.how === 'LINKED' ? 'The file stays in Evidence Management.' : 'It will no longer show on this record.'} confirmLabel={removing?.how === 'LINKED' ? 'Disconnect' : 'Remove'} danger onConfirm={confirmRemove} onCancel={() => setRemoving(null)} />
    </section>
  );
}
