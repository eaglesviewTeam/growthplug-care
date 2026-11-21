'use client';

import { useEffect, useState } from 'react';
import type { EvidenceView } from '@growthplug-care/shared-types';
import { StatusFrom, VERIFICATION_TONES, formatDate, formatFileSize, toast } from '@growthplug-care/shared-ui';
import { downloadEvidence } from '../../lib/download';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface EvidenceListProps {
  entityType: 'ComplianceAssignment' | 'ComplianceReview' | 'CorrectiveAction';
  entityId: string;
  canVerify?: boolean;
  /** Bumps to reload after an upload elsewhere on the page. */
  refreshKey?: number;
  onLoaded?: (items: EvidenceView[]) => void;
}

export function EvidenceList({ entityType, entityId, canVerify, refreshKey = 0, onLoaded }: EvidenceListProps) {
  const [items, setItems] = useState<EvidenceView[]>([]);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setLoading(true);
    services.evidence
      .list({ linkedEntityType: entityType, linkedEntityId: entityId, limit: 50 })
      .then((result) => {
        setItems(result.data);
        onLoaded?.(result.data);
      })
      .catch((error) => toast(messageOf(error), 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, entityId, refreshKey, version]);

  async function verify(item: EvidenceView, status: string) {
    try {
      await services.evidence.verify(item.id, status);
      toast(status === 'VERIFIED' ? 'Evidence verified.' : 'Evidence rejected.');
      setVersion((value) => value + 1);
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  async function download(item: EvidenceView) {
    try {
      await downloadEvidence(item.id, item.fileName);
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (loading && !items.length) return <div className="skeleton" style={{ height: 44 }} />;
  if (!items.length) return <p className="muted small-text" style={{ margin: 0 }}>No files yet.</p>;
  return (
    <ul className="timeline">
      {items.map((item) => (
        <li key={item.id}>
          <div className="grow">
            <strong>{item.title}</strong>
            <div className="cell-sub">{item.fileName} · {formatFileSize(item.sizeBytes)} · added {formatDate(item.createdAt)} by {item.uploadedByName ?? 'someone'}</div>
            {item.expiryDate ? <div className="cell-sub">Valid until {formatDate(item.expiryDate)}</div> : null}
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <StatusFrom map={VERIFICATION_TONES} value={item.verificationStatus} />
            <button type="button" className="btn small" onClick={() => download(item)}>Download</button>
            {canVerify && item.verificationStatus === 'PENDING' ? (
              <>
                <button type="button" className="btn small primary" onClick={() => verify(item, 'VERIFIED')}>Verify</button>
                <button type="button" className="btn small" onClick={() => verify(item, 'REJECTED')}>Reject</button>
              </>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
