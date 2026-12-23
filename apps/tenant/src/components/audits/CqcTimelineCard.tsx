'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CqcTimelineView } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';
import { usePermission } from '../../lib/usePermission';
import { Paged } from '../Paged';
import { services } from '../../lib/api';
import { useCareHomeStore } from '../../store/care-home.store';

/** The care home's published CQC reports, newest first, read from the CQC register for the home chosen in the switcher. */
export function CqcTimelineCard() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canEditHome = usePermission('careHome:edit', careHomeId || undefined);
  const [timeline, setTimeline] = useState<CqcTimelineView | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setTimeline(null);
    setFailed(false);
    if (!careHomeId) return;
    let cancelled = false;
    services.careHomes.cqcReports(careHomeId).then((result) => { if (!cancelled) setTimeline(result); }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [careHomeId]);

  const editLink = careHomeId ? `/administration/care-homes/edit/?id=${careHomeId}` : null;
  return (
    <section className="card" aria-labelledby="cqc-timeline-title" style={{ marginBottom: '1rem' }}>
      <h2 id="cqc-timeline-title" style={{ marginTop: 0, fontSize: '1.1rem' }}>{timeline ? `${timeline.careHomeName}: CQC timeline` : 'CQC timeline'}</h2>
      {!careHomeId ? <p className="muted" style={{ marginBottom: 0 }}>Choose a care home at the top of the page to see its published CQC reports.</p> : null}
      {careHomeId && !timeline && !failed ? <div className="skeleton" style={{ height: 80 }} aria-busy="true" /> : null}
      {failed ? <p className="muted" style={{ marginBottom: 0 }}>The CQC timeline could not be loaded just now. Try again shortly.</p> : null}
      {timeline?.status === 'NO_LOCATION_ID' ? <p style={{ marginBottom: 0 }}>This home has no CQC location ID yet, so its reports cannot be found. {canEditHome && editLink ? <Link href={editLink}>Add the CQC location ID</Link> : 'Ask an administrator to add it to the care home.'}</p> : null}
      {timeline?.status === 'NOT_CONNECTED' ? <p style={{ marginBottom: 0 }}>The CQC register is not connected yet, so reports cannot be listed here. {timeline.publicReportsUrl ? <>You can read them on <a href={timeline.publicReportsUrl} target="_blank" rel="noopener noreferrer">the CQC website</a>.</> : null}</p> : null}
      {timeline?.status === 'UNAVAILABLE' ? <p style={{ marginBottom: 0 }}>The CQC register could not be reached just now. {timeline.publicReportsUrl ? <>Meanwhile you can read the reports on <a href={timeline.publicReportsUrl} target="_blank" rel="noopener noreferrer">the CQC website</a>.</> : null}</p> : null}
      {timeline?.status === 'OK' ? (
        <>
          {timeline.overallRating ? <p style={{ marginTop: 0 }}>Latest overall rating on the CQC register: <strong>{timeline.overallRating}</strong></p> : null}
          {timeline.reports.length ? (
            <Paged items={timeline.reports}>{(page) => (
            <ul className="timeline">
              {page.map((report) => (
                <li key={report.id}>
                  <time>{report.reportDate ? formatDate(report.reportDate) : 'Date not given'}</time>
                  <div>
                    <strong>{report.reportType ? `${report.reportType} report` : 'Inspection report'}</strong>
                    {report.firstVisitDate ? <div className="cell-sub">Inspectors first visited on {formatDate(report.firstVisitDate)}</div> : null}
                    <a href={report.url} target="_blank" rel="noopener noreferrer">Read it on the CQC website</a>
                  </div>
                </li>
              ))}
            </ul>
            )}</Paged>
          ) : <p className="muted">The register lists no reports for this home yet.</p>}
          <p className="cell-sub" style={{ marginBottom: 0 }}>From the CQC register{timeline.fetchedAt ? `, checked ${formatDate(timeline.fetchedAt)}` : ''}. It is refreshed every few hours.</p>
        </>
      ) : null}
    </section>
  );
}
