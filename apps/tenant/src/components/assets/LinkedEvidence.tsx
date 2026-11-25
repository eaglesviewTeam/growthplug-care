'use client';

import { useRef, useState } from 'react';
import { toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { EvidenceList } from '../compliance/EvidenceList';

interface LinkedEvidenceProps {
  entityType: 'Asset' | 'WorkOrder';
  entityId: string;
  canAdd: boolean;
  title?: string;
  addLabel?: string;
}

/** Photos, certificates and service reports kept with an asset or a job. */
export function LinkedEvidence({ entityType, entityId, canAdd, title = 'Photos and documents', addLabel = '＋ Add a file' }: LinkedEvidenceProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  async function upload(file: File) {
    const form = new FormData();
    form.append('title', file.name.replace(/\.[^.]+$/, '').slice(0, 150) || 'Evidence');
    form.append('linkedEntityType', entityType);
    form.append('linkedEntityId', entityId);
    form.append('file', file);
    setBusy(true);
    try {
      await services.evidence.upload(form);
      toast('File added.');
      setRefreshKey((value) => value + 1);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="card">
      <div className="row between">
        <h3 style={{ margin: 0 }}>{title}</h3>
        {canAdd ? (
          <>
            <input ref={input} type="file" accept={ACCEPTED_FILE_TYPES} hidden aria-label="Add a file" onChange={(event) => event.target.files?.[0] && void upload(event.target.files[0])} />
            <button type="button" className="btn small" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : addLabel}</button>
          </>
        ) : null}
      </div>
      <EvidenceList entityType={entityType} entityId={entityId} refreshKey={refreshKey} />
    </div>
  );
}
