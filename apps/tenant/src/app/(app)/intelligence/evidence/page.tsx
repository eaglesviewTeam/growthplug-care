'use client';

import { useState } from 'react';
import type { EvidenceClassificationView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { AiNotice } from '../../../../components/intelligence/AiNotice';
import { IntelligenceTabs } from '../../../../components/intelligence/IntelligenceTabs';
import { ReviewSuggestionPanel } from '../../../../components/intelligence/ReviewSuggestionPanel';
import { CLASSIFICATION_STATUS_OPTIONS, CLASSIFICATION_TONES, confidenceLabel } from '../../../../constants/intelligence';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** Suggested categories and requirements for uploaded evidence. Nothing is applied until it is accepted here. */
export default function EvidenceSuggestionsPage() {
  const canEdit = usePermission('evidence:edit');
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: 'SUGGESTED', careHomeId: careHomeContext });
  const [reviewing, setReviewing] = useState<EvidenceClassificationView | null>(null);
  const list = usePaginatedList<EvidenceClassificationView>((query) => services.intelligence.evidence.list(query), filters);

  if (!canEdit) return <div className="card empty"><strong>You do not have permission to review evidence suggestions.</strong></div>;

  return (
    <>
      <PageHeader title="Evidence suggestions" subtitle="When evidence is uploaded, a category, a clearer title and a matching requirement are suggested here." />
      <IntelligenceTabs />
      <AiNotice />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search file names and titles…" filters={[{ key: 'status', label: 'statuses', options: CLASSIFICATION_STATUS_OPTIONS }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => row.status === 'SUGGESTED' && setReviewing(row)}
          emptyTitle="No suggestions to show"
          emptyHint="They appear after evidence is uploaded."
          columns={[
            { key: 'file', header: 'Evidence', render: (row) => <><div className="cell-title">{row.evidenceTitle}</div><div className="cell-sub">{row.fileName}{row.careHomeName ? ` · ${row.careHomeName}` : ''}</div></> },
            { key: 'category', header: 'Suggested category', render: (row) => <>{row.suggestedCategory ?? '—'}{row.suggestedTitle ? <div className="cell-sub">Title: {row.suggestedTitle}</div> : null}</> },
            { key: 'requirement', header: 'Matching requirement', render: (row) => (row.suggestedRequirementReference ? <>{row.suggestedRequirementReference}<div className="cell-sub">{row.suggestedRequirementTitle}</div></> : <span className="muted">None found</span>) },
            { key: 'confidence', header: 'Confidence', render: (row) => `${confidenceLabel(row.confidence)} (${Math.round(row.confidence * 100)}%)` },
            { key: 'status', header: 'Status', render: (row) => <><StatusFrom map={CLASSIFICATION_TONES} value={row.status} />{row.reviewedAt ? <div className="cell-sub">{formatDate(row.reviewedAt)}</div> : null}</> },
            { key: 'action', header: '', render: (row) => (row.status === 'SUGGESTED' ? <button type="button" className="btn small" onClick={(event) => { event.stopPropagation(); setReviewing(row); }}>Review</button> : null) },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {reviewing ? <ReviewSuggestionPanel suggestion={reviewing} onClose={() => setReviewing(null)} onDone={list.reload} /> : null}
    </>
  );
}
