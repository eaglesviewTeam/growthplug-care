'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { AssessmentSummary, CareJourney } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';

/** The assessments done for someone, each a link straight to it, so the reason a place was offered or declined is one click away. */
export function AssessmentLinksCard({ residentId, careHomeId }: { residentId: string; careHomeId: string }) {
  const canView = usePermission('clinical:view', careHomeId);
  const [rows, setRows] = useState<AssessmentSummary[] | null>(null);
  const [journey, setJourney] = useState<CareJourney | null>(null);
  useEffect(() => {
    if (!canView) return;
    services.care.assessments.list({ residentId, limit: 50 }).then((result) => setRows(result.data)).catch(() => setRows([]));
    services.careJourney.get(residentId).then(setJourney).catch(() => setJourney(null));
  }, [canView, residentId]);
  if (!canView) return null;
  return (
    <div className="card">
      <div className="row between">
        <h3 style={{ margin: 0 }}>Assessments</h3>
        <Link className="btn small" href={`/care/residents/journey/?id=${residentId}`}>Open care journey</Link>
      </div>
      {journey?.forms.some((form) => form.latest) ? (
        <ul className="timeline">
          {journey.forms.filter((form) => form.latest).map((form) => (
            <li key={form.key}>
              <time>{formatDate(form.latest?.submittedAt ?? '')}</time>
              <div><Link href={`/care/responses/?id=${form.latest?.id}`}><strong>{form.name}</strong></Link><div className="cell-sub">{form.latest?.submittedByName}</div></div>
            </li>
          ))}
        </ul>
      ) : null}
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
