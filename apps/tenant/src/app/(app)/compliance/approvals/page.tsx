'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ComplianceReviewView } from '@growthplug-care/shared-types';
import { APPROVAL_STATUS_TONES, COMPLIANCE_STATUS_TONES, DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { CqcDomainBadges } from '../../../../components/compliance/CqcDomainBadges';
import { RatingBadge } from '../../../../components/compliance/CqcPerformanceCard';
import { APPROVAL_SOURCE_LABELS, FRAMEWORK_MODE_LABELS } from '../../../../constants/compliance';
import { DecisionDialog } from '../../../../components/compliance/DecisionDialog';
import { APPROVAL_STATUS_OPTIONS } from '../../../../constants/list-filters';
import { services } from '../../../../lib/api';
import { useAuthStore } from '../../../../store/auth.store';

export default function ApprovalsPage() {
  const router = useRouter();
  const myId = useAuthStore((state) => state.profile?.id);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', approvalStatus: 'PENDING' });
  const [decision, setDecision] = useState<{ review: ComplianceReviewView; mode: 'approve' | 'return' } | null>(null);
  const list = usePaginatedList<ComplianceReviewView>((query) => services.compliance.reviewQueue(query), filters);

  return (
    <>
      <PageHeader title="Approvals" subtitle="Everything waiting for a second person: compliance reviews, CQC assessments, evidence and improvement actions. You cannot decide something you submitted or led yourself." actions={<Link href="/compliance/" className="btn">Back to the register</Link>} />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search…" filters={[{ key: 'approvalStatus', label: 'decisions', options: APPROVAL_STATUS_OPTIONS }]} />
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(row.openLink ?? `/compliance/detail/?id=${row.assignmentId}`)}
          emptyTitle="Nothing is waiting for you"
          columns={[
            { key: 'source', header: 'Source', render: (row) => APPROVAL_SOURCE_LABELS[row.source ?? 'COMPLIANCE_REGISTER'] },
            { key: 'requirement', header: 'Requirement', render: (row) => <><div className="cell-title">{row.requirementTitle}</div><div className="cell-sub">{row.careHomeName}</div></> },
            { key: 'framework', header: 'Framework', render: (row) => (row.framework ? FRAMEWORK_MODE_LABELS[row.framework] : <span className="muted">—</span>) },
            { key: 'domain', header: 'CQC domain', render: (row) => <CqcDomainBadges domains={row.cqcDomains ?? []} /> },
            { key: 'result', header: 'Reported result', render: (row) => ((row.source ?? 'COMPLIANCE_REGISTER') === 'COMPLIANCE_REGISTER' ? <StatusFrom map={COMPLIANCE_STATUS_TONES} value={row.newStatus} /> : <span className="muted">—</span>) },
            { key: 'rating', header: 'Rating submitted', render: (row) => (row.ratingSubmitted ? <RatingBadge rating={row.ratingSubmitted} /> : <span className="muted">—</span>) },
            { key: 'by', header: 'Submitted by', render: (row) => <>{row.reviewerName}<div className="cell-sub">{formatDate(row.createdAt)}</div></> },
            { key: 'decision', header: 'Decision', render: (row) => <><StatusFrom map={APPROVAL_STATUS_TONES} value={row.approvalStatus} />{row.approvalComments ? <div className="cell-sub">“{row.approvalComments}”</div> : null}</> },
            {
              key: 'actions',
              header: '',
              render: (row) =>
                row.approvalStatus === 'PENDING' && row.reviewerId !== myId ? (
                  <div className="row" onClick={(event) => event.stopPropagation()}>
                    <button type="button" className="btn small primary" onClick={() => setDecision({ review: row, mode: 'approve' })}>Approve</button>
                    <button type="button" className="btn small" onClick={() => setDecision({ review: row, mode: 'return' })}>Send back</button>
                  </div>
                ) : null,
            },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {decision ? <DecisionDialog reviewId={decision.review.id} source={decision.review.source} mode={decision.mode} title={decision.mode === 'approve' ? 'Approve this review' : 'Send this review back'} onClose={() => setDecision(null)} onDecided={list.reload} /> : null}
    </>
  );
}
