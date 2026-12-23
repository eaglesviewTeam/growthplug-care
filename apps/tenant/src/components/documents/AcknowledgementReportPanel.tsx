'use client';

import { useEffect, useState } from 'react';
import type { AcknowledgementReport } from '@growthplug-care/shared-types';
import { StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { Paged } from '../Paged';
import { ACKNOWLEDGEMENT_TONES } from '../../constants/documents';
import { services } from '../../lib/api';

/** How many of the people asked have read the published version, and who still has to. */
export function AcknowledgementReportPanel({ documentId, refreshKey }: { documentId: string; refreshKey: number }) {
  const [report, setReport] = useState<AcknowledgementReport | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    services.documents.acknowledgementReport(documentId).then(setReport).catch(() => setReport(null));
  }, [documentId, refreshKey]);

  if (!report) return null;
  if (!report.total) return <div className="card"><h3>Acknowledgements</h3><p className="muted" style={{ marginBottom: 0 }}>Nobody has been asked to acknowledge this version.</p></div>;
  const rows = showAll ? report.people : report.people.filter((person) => person.status === 'PENDING');

  return (
    <div className="card">
      <div className="row between"><h3 style={{ margin: 0 }}>Acknowledgements (version {report.versionLabel})</h3><strong>{report.percent}%</strong></div>
      <div role="progressbar" aria-valuenow={report.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Acknowledged" style={{ height: 10, borderRadius: 6, background: 'var(--border)', margin: '.75rem 0', overflow: 'hidden' }}>
        <div style={{ width: `${report.percent}%`, height: '100%', background: 'var(--green)' }} />
      </div>
      <p className="muted small-text" style={{ marginTop: 0 }}>{report.acknowledged} of {report.total} done · {report.outstanding} still to read{report.overdue ? ` · ${report.overdue} overdue` : ''}</p>
      {report.byHome.length > 1 ? (
        <ul className="timeline">{report.byHome.map((home) => <li key={home.careHomeId ?? 'none'}><strong>{home.careHomeName}</strong> <span className="muted">{home.acknowledged} of {home.total} ({home.percent}%)</span></li>)}</ul>
      ) : null}
      <div className="row between" style={{ marginTop: '.5rem' }}>
        <strong>{showAll ? 'Everyone asked' : 'Still to read'}</strong>
        <button type="button" className="btn small" onClick={() => setShowAll((value) => !value)}>{showAll ? 'Show only outstanding' : 'Show everyone'}</button>
      </div>
      {!rows.length ? <p className="muted">Everyone has read it.</p> : (
        <Paged key={showAll ? 'all' : 'pending'} items={rows}>
          {(page) => (
            <ul className="timeline">
              {page.map((person) => (
                <li key={person.id}>
                  <div>
                    <strong>{person.userName}</strong> <StatusFrom map={ACKNOWLEDGEMENT_TONES} value={person.status} />{person.isOverdue ? <span className="badge r"> Overdue</span> : null}
                    <div className="cell-sub">{[person.jobTitle, person.careHomeName].filter(Boolean).join(' · ')}{person.status === 'PENDING' ? ` · due ${formatDate(person.dueDate)}` : person.acknowledgedAt ? ` · done ${formatDate(person.acknowledgedAt)}` : ''}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Paged>
      )}
    </div>
  );
}
