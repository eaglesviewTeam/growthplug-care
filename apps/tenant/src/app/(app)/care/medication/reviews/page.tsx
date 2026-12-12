'use client';

import { useCallback, useEffect, useState } from 'react';
import { MEDICATION_ERROR_KIND_LABELS } from '@growthplug-care/shared-types';
import type { GpReviewOverviewRow, MedicationErrorView } from '@growthplug-care/shared-types';
import { DataTable, PageHeader, StatusFrom, formatDate, formatDateTime } from '@growthplug-care/shared-ui';
import Link from 'next/link';
import { ReportErrorPanel } from '../../../../../components/care/medication/ReportErrorPanel';
import { ReviewErrorPanel } from '../../../../../components/care/medication/ReviewErrorPanel';
import { MEDICATION_ERROR_SEVERITY_TONES, MEDICATION_ERROR_STATUS_TONES, NO_GP_REVIEW_TEXT } from '../../../../../constants/medication-oversight';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';

/** Medicine errors reported for review, and which residents are due a GP review of their medicine list. */
export default function MedicationReviewsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canReport = usePermission('medication:create');
  const canReview = usePermission('medication:approve');
  const [errors, setErrors] = useState<MedicationErrorView[] | null>(null);
  const [reviews, setReviews] = useState<GpReviewOverviewRow[] | null>(null);
  const [failure, setFailure] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reviewing, setReviewing] = useState<MedicationErrorView | null>(null);

  const load = useCallback(() => {
    const query = careHomeId ? { careHomeId } : undefined;
    services.careMedication.errors(query).then((result) => { setErrors(result); setFailure(''); }).catch((problem) => setFailure(messageOf(problem)));
    services.careMedication.gpReviewOverview(careHomeId || undefined).then(setReviews).catch(() => setReviews([]));
  }, [careHomeId]);
  useEffect(load, [load]);

  return (
    <>
      <PageHeader title="Reviews and errors" subtitle="Medicine errors reported for review, and when each resident's medicine list was last reviewed by their GP." actions={canReport ? <button type="button" className="btn primary" onClick={() => setReporting(true)}>Report an error</button> : undefined} />
      {failure ? <div className="alert r" role="alert">{failure}</div> : null}
      <div className="card flush">
        <h3 style={{ margin: '1rem 1rem 0' }}>Reported errors</h3>
        <DataTable
          loading={!errors && !failure}
          rows={errors ?? []}
          rowKey={(row) => row.id}
          emptyTitle="No errors reported"
          columns={[
            { key: 'what', header: 'What happened', render: (row) => <><div className="cell-title">{MEDICATION_ERROR_KIND_LABELS[row.kind]}</div><div className="cell-sub">{[row.residentName, row.medicationName].filter(Boolean).join(' · ')}{row.residentName || row.medicationName ? ' · ' : ''}{formatDateTime(row.occurredAt)}</div></> },
            { key: 'severity', header: 'Harm', render: (row) => <StatusFrom map={MEDICATION_ERROR_SEVERITY_TONES} value={row.severity} /> },
            { key: 'status', header: 'Status', render: (row) => <><StatusFrom map={MEDICATION_ERROR_STATUS_TONES} value={row.status} />{row.reviewedByName ? <div className="cell-sub">{row.reviewedByName}{row.reviewNote ? `: ${row.reviewNote}` : ''}</div> : null}</> },
            { key: 'who', header: 'Reported by', render: (row) => row.reportedByName },
            { key: 'action', header: '', render: (row) => (canReview && row.status === 'OPEN' ? <button type="button" className="btn small" onClick={() => setReviewing(row)}>Review</button> : null) },
          ]}
        />
      </div>
      <div className="card flush" style={{ marginTop: '1rem' }}>
        <h3 style={{ margin: '1rem 1rem 0' }}>GP review of each resident's medicine list</h3>
        <DataTable
          loading={!reviews}
          rows={reviews ?? []}
          rowKey={(row) => row.residentId}
          emptyTitle="No residents have medicines"
          columns={[
            { key: 'resident', header: 'Resident', render: (row) => <Link href={`/care/medication/chart/?id=${row.residentId}`}>{row.residentName}</Link> },
            { key: 'last', header: 'Last reviewed', render: (row) => (row.lastReviewedOn ? <>{formatDate(row.lastReviewedOn)}{row.gpName ? <div className="cell-sub">{row.gpName}</div> : null}</> : <span className="muted">{NO_GP_REVIEW_TEXT}</span>) },
            { key: 'due', header: '', render: (row) => (row.isDue ? <span className="badge a">Review due</span> : <span className="badge g">Up to date</span>) },
          ]}
        />
      </div>
      {reporting ? <ReportErrorPanel careHomeId={careHomeId} onClose={() => setReporting(false)} onSaved={load} /> : null}
      {reviewing ? <ReviewErrorPanel report={reviewing} onClose={() => setReviewing(null)} onSaved={load} /> : null}
    </>
  );
}
