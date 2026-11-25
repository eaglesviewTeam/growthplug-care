'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { EvidenceView } from '@growthplug-care/shared-types';
import { formatDate, formatFileSize, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import { services } from '../../lib/api';
import { downloadEvidence } from '../../lib/download';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

/** Photos, statements and other files that belong to an incident. */
export function IncidentEvidence({ incidentId, careHomeId, canAdd }: { incidentId: string; careHomeId: string; canAdd: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const canView = usePermission('evidence:view', careHomeId);
  const canUpload = usePermission('evidence:create', careHomeId) && canAdd;
  const [items, setItems] = useState<EvidenceView[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!canView) return;
    services.evidence.list({ linkedEntityType: 'Incident', linkedEntityId: incidentId, limit: 50 }).then((result) => setItems(result.data)).catch(() => undefined);
  }, [incidentId, canView]);
  useEffect(load, [load]);

  async function upload(file: File) {
    const form = new FormData();
    form.append('title', file.name);
    form.append('linkedEntityType', 'Incident');
    form.append('linkedEntityId', incidentId);
    form.append('file', file);
    setBusy(true);
    try {
      await services.evidence.upload(form);
      toast('File added.');
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="card">
      <h3>Files and photos</h3>
      {canView ? (items.length ? (
        <ul className="timeline">
          {items.map((item) => (
            <li key={item.id}>
              <div className="grow"><strong>{item.title}</strong><div className="cell-sub">{formatFileSize(item.sizeBytes)} · added {formatDate(item.createdAt)} by {item.uploadedByName ?? 'someone'}</div></div>
              <button type="button" className="btn small" onClick={() => downloadEvidence(item.id, item.fileName).catch((error) => toast(messageOf(error), 'error'))}>Download</button>
            </li>
          ))}
        </ul>
      ) : <p className="muted small-text" style={{ marginTop: 0 }}>No files yet.</p>) : null}
      {canUpload ? (
        <div className="field">
          <label htmlFor="incident-file">Add a file</label>
          <input id="incident-file" ref={input} type="file" accept={ACCEPTED_FILE_TYPES} disabled={busy} onChange={(event) => event.target.files?.[0] && void upload(event.target.files[0])} />
          <span className="hint">PDF, Word, Excel, text or a photo. Up to 15 MB.</span>
        </div>
      ) : null}
    </div>
  );
}
