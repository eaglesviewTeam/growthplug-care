'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { EvidenceView } from '@growthplug-care/shared-types';
import { formatDate, formatFileSize, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import { services } from '../../lib/api';
import { downloadEvidence } from '../../lib/download';
import { messageOf } from '../../lib/validation';

const ENTITY_TYPE = 'SafeguardingCase';

/** Files for a case. Opening or adding one is written to the case's access history. */
export function CaseEvidence({ caseId, canAdd, onChanged }: { caseId: string; canAdd: boolean; onChanged: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<EvidenceView[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    services.evidence.list({ linkedEntityType: ENTITY_TYPE, linkedEntityId: caseId, limit: 50 }).then((result) => setItems(result.data)).catch(() => setItems([]));
  }, [caseId]);
  useEffect(load, [load]);

  async function upload(file: File) {
    const form = new FormData();
    form.append('title', file.name.replace(/\.[^.]+$/, '').slice(0, 150) || 'Evidence');
    form.append('linkedEntityType', ENTITY_TYPE);
    form.append('linkedEntityId', caseId);
    form.append('file', file);
    setBusy(true);
    try {
      await services.evidence.upload(form);
      toast('File added.');
      load();
      onChanged();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  async function download(item: EvidenceView) {
    try {
      await downloadEvidence(item.id, item.fileName);
      onChanged();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  return (
    <div className="card">
      <div className="row between">
        <h3 style={{ margin: 0 }}>Evidence</h3>
        {canAdd ? (
          <>
            <input ref={input} type="file" accept={ACCEPTED_FILE_TYPES} hidden onChange={(event) => event.target.files?.[0] && upload(event.target.files[0])} />
            <button type="button" className="btn small" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : 'Add a file'}</button>
          </>
        ) : null}
      </div>
      {!items.length ? <p className="muted small-text" style={{ marginBottom: 0 }}>No files yet.</p> : (
        <ul className="timeline">
          {items.map((item) => (
            <li key={item.id}>
              <div className="grow"><strong>{item.title}</strong><div className="cell-sub">{item.fileName} · {formatFileSize(item.sizeBytes)} · added {formatDate(item.createdAt)}</div></div>
              <button type="button" className="btn small" onClick={() => download(item)}>Download</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
