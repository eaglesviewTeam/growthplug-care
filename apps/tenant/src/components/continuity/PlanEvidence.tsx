'use client';

import { useRef, useState } from 'react';
import { toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { EvidenceList } from '../compliance/EvidenceList';

/** Floor plans, assembly-point maps and signed-off copies that belong with the plan. */
export function PlanEvidence({ planId, canAdd }: { planId: string; canAdd: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  async function upload(file: File) {
    const form = new FormData();
    form.append('title', file.name.replace(/\.[^.]+$/, '').slice(0, 150) || 'Plan file');
    form.append('linkedEntityType', 'ContinuityPlan');
    form.append('linkedEntityId', planId);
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
        <h3 style={{ margin: 0 }}>Maps and files</h3>
        {canAdd ? (
          <>
            <input ref={input} type="file" accept={ACCEPTED_FILE_TYPES} hidden aria-label="Add a file" onChange={(event) => event.target.files?.[0] && void upload(event.target.files[0])} />
            <button type="button" className="btn small" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : '＋ Add a file'}</button>
          </>
        ) : null}
      </div>
      <EvidenceList entityType="ContinuityPlan" entityId={planId} refreshKey={refreshKey} />
    </div>
  );
}
