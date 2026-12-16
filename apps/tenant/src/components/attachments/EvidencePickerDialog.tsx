'use client';

import { useEffect, useState } from 'react';
import type { EvidenceView } from '@growthplug-care/shared-types';
import { ModalDialog, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

const PICKER_PAGE_SIZE = 20;

interface EvidencePickerDialogProps {
  open: boolean;
  /** Narrows the list to one home's files when the record belongs to a home. */
  careHomeId?: string;
  /** Files already connected, so they are not offered twice. */
  excludeIds?: string[];
  onClose: () => void;
  onPick: (files: EvidenceView[]) => void | Promise<void>;
}

/** Choose files that already live in Evidence Management, so one file can back up several records. */
export function EvidencePickerDialog({ open, careHomeId, excludeIds = [], onClose, onPick }: EvidencePickerDialogProps) {
  const [search, setSearch] = useState('');
  const [files, setFiles] = useState<EvidenceView[]>([]);
  const [chosen, setChosen] = useState<EvidenceView[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const timer = setTimeout(() => {
      services.evidence
        .list({ search: search || undefined, careHomeId: careHomeId || undefined, limit: PICKER_PAGE_SIZE })
        .then((result) => setFiles(result.data.filter((file) => !excludeIds.includes(file.id))))
        .catch((error) => toast(messageOf(error), 'error'))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, search, careHomeId]);

  useEffect(() => { if (!open) { setChosen([]); setSearch(''); } }, [open]);

  const toggle = (file: EvidenceView) => setChosen((current) => (current.some((entry) => entry.id === file.id) ? current.filter((entry) => entry.id !== file.id) : [...current, file]));

  async function confirm() {
    setBusy(true);
    try { await onPick(chosen); onClose(); } catch (error) { toast(messageOf(error), 'error'); } finally { setBusy(false); }
  }

  return (
    <ModalDialog open={open} title="Connect from Evidence Management" onClose={onClose} wide footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" disabled={!chosen.length || busy} onClick={confirm}>{busy ? 'Connecting…' : `Connect ${chosen.length || ''} file${chosen.length === 1 ? '' : 's'}`}</button></>}>
      <TextField label="Search files" value={search} onChange={setSearch} placeholder="Title or file name" />
      {loading ? <div className="skeleton" style={{ height: 80 }} /> : files.length ? (
        <ul className="plain-list" style={{ maxHeight: '45vh', overflowY: 'auto' }}>
          {files.map((file) => (
            <li key={file.id}>
              <label className="row" style={{ gap: '.6rem', alignItems: 'flex-start', cursor: 'pointer' }}>
                <input type="checkbox" checked={chosen.some((entry) => entry.id === file.id)} onChange={() => toggle(file)} />
                <span><strong>{file.title}</strong><span className="cell-sub" style={{ display: 'block' }}>{file.fileName} · added {formatDate(file.createdAt)}{file.expiryDate ? ` · valid until ${formatDate(file.expiryDate)}` : ''}</span></span>
              </label>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No files found in Evidence Management.</p>}
    </ModalDialog>
  );
}
