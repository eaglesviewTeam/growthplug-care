'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { AssessmentSummary } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';

/** The assessments done for someone, each a link straight to it, so the reason a place was offered or declined is one click away. */
export function AssessmentLinksCard({ residentId, careHomeId }: { residentId: string; careHomeId: string }) {
  const canView = usePermission('clinical:view', careHomeId);
  const [rows, setRows] = useState<AssessmentSummary[] | null>(null);
  useEffect(() => {
    if (canView) services.care.assessments.list({ residentId, limit: 50 }).then((result) => setRows(result.data)).catch(() => setRows([]));
  }, [canView, residentId]);
  if (!canView) return null;
  return (
    <div className="card">
      <div className="row between">
        <h3 style={{ margin: 0 }}>Assessments</h3>
        <Link className="btn small" href={`/care/residents/journey/?id=${residentId}`}>Open care journey</Link>
      </div>
      {rows === null ? <div className="skeleton" style={{ height: 44 }} /> : !rows.length ? <p className="muted" style={{ marginBottom: 0 }}>No assessments yet. Start them from the care journey.</p> : (
        <ul className="timeline" style={{ marginBottom: 0 }}>
          {rows.map((row) => (
            <li key={row.id}>
              <time>{formatDate(row.assessedAt)}</time>
              <div><Link href={`/care/residents/journey/?id=${residentId}`}><strong>{row.typeLabel}</strong></Link><div className="cell-sub">{row.assessorName}{row.outcome ? ` · ${row.outcome}` : ''}</div></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
