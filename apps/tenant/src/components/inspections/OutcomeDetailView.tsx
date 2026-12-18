'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CQC_DOMAINS, type InspectionOutcomeView } from '@growthplug-care/shared-types';
import { ConfirmDialog, PageHeader, StatusBadge, formatDate, toast } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_LABELS } from '../../constants/cqc';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { RaiseActionPanel } from '../actions/RaiseActionPanel';
import { AttachmentsPanel } from '../attachments/AttachmentsPanel';
import { AuditTrail } from '../attachments/AuditTrail';
import { RatingBadge } from '../compliance/CqcPerformanceCard';
import { RecordOutcomePanel } from './RecordOutcomePanel';
import { ReportReaderPanel } from './ReportReaderPanel';

/**
 * One official inspection outcome: its five key-question ratings, the report files, the changes made to it, and the
 * actions raised from it. An outcome can be edited or archived, never deleted.
 */
export function OutcomeDetailView({ outcome }: { outcome: InspectionOutcomeView }) {
  const router = useRouter();
  const canEdit = usePermission('compliance:edit', outcome.careHomeId);
  const canRaise = usePermission('correctiveAction:create', outcome.careHomeId);
  const [current, setCurrent] = useState(outcome);
  const [editing, setEditing] = useState(false);
  const [raising, setRaising] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [trailKey, setTrailKey] = useState(0);
  const archived = !!current.archivedAt;

  const refresh = (next: InspectionOutcomeView) => { setCurrent(next); setTrailKey((value) => value + 1); };

  async function toggleArchive() {
    try {
      refresh(archived ? await services.cqc.restoreOutcome(current.id) : await services.cqc.archiveOutcome(current.id));
      toast(archived ? 'Outcome restored.' : 'Outcome archived. It is kept for the record.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setArchiving(false);
    }
  }

  return (
    <>
      <PageHeader
        title={`${current.reference} · ${current.careHomeName}`}
        subtitle={`${current.inspectorBody} inspection on ${formatDate(current.inspectedAt)}`}
        actions={<>
          <button type="button" className="btn" onClick={() => router.push('/compliance/cqc/assessments/?group=EXTERNAL')}>← Back to inspections</button>
          {canEdit ? <button type="button" className="btn" onClick={() => (archived ? void toggleArchive() : setArchiving(true))}>{archived ? 'Restore' : 'Archive'}</button> : null}
          {canEdit && !archived ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit</button> : null}
          {canRaise && !archived ? <button type="button" className="btn primary" onClick={() => setRaising(true)}>＋ Create action</button> : null}
        </>}
      />
      <div className="stack">
      {archived ? <div className="alert a"><span>Archived on {formatDate(current.archivedAt as string)}. It stays on record but is left out of the overview.</span></div> : null}
      <div className="card">
      <div className="grid auto" style={{ gap: '1rem' }}>
        <div><div className="muted small-text">Inspected by</div><strong>{current.inspectorBody}</strong></div>
        <div><div className="muted small-text">Inspected on</div><strong>{formatDate(current.inspectedAt)}</strong></div>
        <div><div className="muted small-text">Report published</div><strong>{current.publishedAt ? formatDate(current.publishedAt) : '—'}</strong></div>
        <div><div className="muted small-text">Overall rating</div><RatingBadge rating={current.overallRating} /></div>
      </div>
      <h3>Rating for each key question</h3>
      <dl className="cqc-ratings">
        {CQC_DOMAINS.map((domain) => (
          <div key={domain}><dt>{CQC_DOMAIN_LABELS[domain]}</dt><dd>{current.domainRatings[domain] ? <RatingBadge rating={current.domainRatings[domain] ?? null} /> : <StatusBadge tone="n">Not given</StatusBadge>}</dd></div>
        ))}
      </dl>
      {current.summary ? <><h3>Summary</h3><p style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{current.summary}</p></> : null}
      {current.reportUrl ? <p><a href={current.reportUrl} target="_blank" rel="noopener noreferrer" className="btn small">Open the published report</a></p> : null}
      <p className="small-text"><Link href={`/actions/inspection/?sourceId=${current.id}`}>{current.openActionCount} open action{current.openActionCount === 1 ? '' : 's'} raised from this report</Link></p>
      </div>
      {canEdit && !archived ? <ReportReaderPanel outcome={current} canRaise={canRaise} onRaised={() => refresh(current)} /> : null}
      <AttachmentsPanel entityType="InspectionOutcome" entityId={current.id} careHomeId={current.careHomeId} title="Report and evidence" canEdit={false} key={editing ? 'editing' : 'viewing'} />
      <AuditTrail entityType="InspectionOutcome" entityId={current.id} refreshKey={trailKey} />
      {editing ? <RecordOutcomePanel outcome={current} onClose={() => setEditing(false)} onSaved={refresh} /> : null}
      {raising ? <RaiseActionPanel seed={{ sourceType: 'INSPECTION', sourceId: current.id, careHomeId: current.careHomeId, title: `Put right: ${current.reference} finding`, sourceLabel: `${current.reference} (${current.inspectorBody}, ${formatDate(current.inspectedAt)})` }} onClose={() => setRaising(false)} onRaised={() => refresh(current)} /> : null}
      <ConfirmDialog open={archiving} title="Archive this outcome?" message="It is kept with its full history and can be restored, but no longer counts towards the overview." confirmLabel="Archive" onConfirm={toggleArchive} onCancel={() => setArchiving(false)} />
      </div>
    </>
  );
}
