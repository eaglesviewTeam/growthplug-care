'use client';

import { useRef, useState } from 'react';
import { toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { EvidenceList } from '../compliance/EvidenceList';

/** The signed contract, amendments and renewal letters. */
export function ContractEvidence({ contractId, canAdd }: { contractId: string; canAdd: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  async function upload(file: File) {
    const form = new FormData();
    form.append('title', file.name.replace(/\.[^.]+$/, '').slice(0, 150) || 'Evidence');
    form.append('linkedEntityType', 'BusinessContract');
    form.append('linkedEntityId', contractId);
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
        <h3 style={{ margin: 0 }}>Contract documents</h3>
        {canAdd ? (
          <>
            <input ref={input} type="file" accept={ACCEPTED_FILE_TYPES} hidden aria-label="Add a file" onChange={(event) => event.target.files?.[0] && void upload(event.target.files[0])} />
            <button type="button" className="btn small" onClick={() => input.current?.click()} disabled={busy}>{busy ? 'Uploading…' : 'Add a file'}</button>
          </>
        ) : null}
      </div>
      <EvidenceList entityType="BusinessContract" entityId={contractId} refreshKey={refreshKey} />
    </div>
  );
}
