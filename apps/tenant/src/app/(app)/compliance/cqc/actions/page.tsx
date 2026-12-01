'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { CorrectiveActionSummary } from '@growthplug-care/shared-types';
import { ACTION_STATUS_TONES, DataTable, ListToolbar, PageHeader, Paginator, RISK_LEVEL_TONES, StatusFrom, describeDue, usePaginatedList } from '@growthplug-care/shared-ui';
import { RaiseActionPanel } from '../../../../../components/actions/RaiseActionPanel';
import { ACTION_SOURCE_LABELS } from '../../../../../constants/cqc-ui';
import { ACTION_STATUS_OPTIONS, RISK_LEVEL_OPTIONS } from '../../../../../constants/list-filters';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../../store/care-home.store';

const SOURCE_OPTIONS = Object.entries(ACTION_SOURCE_LABELS).map(([value, label]) => ({ value, label }));

/** The central register of gaps and the actions that close them, whatever found the gap. It is the same register as Corrective actions. */
export default function ImprovementActionsPage() {
  const router = useRouter();
  const canRaise = usePermission('correctiveAction:create');
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', priority: '', sourceType: '' });
  const [raising, setRaising] = useState(false);
  const list = usePaginatedList<CorrectiveActionSummary>((request) => services.actions.list(request), { ...filters, careHomeId: careHomeContext });

  return (
    <>
      <PageHeader
        title="Improvement Actions"
        subtitle="Gaps found by CQC assessments, compliance reviews, audits, inspections, incidents, complaints and regulatory breaches, and what is being done about each. A finished action is verified by someone else before it closes."
        actions={canRaise ? <button type="button" className="btn primary" onClick={() => setRaising(true)}>＋ Raise improvement action</button> : null}
      />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search actions…" filters={[
          { key: 'status', label: 'statuses', options: ACTION_STATUS_OPTIONS },
          { key: 'priority', label: 'priorities', options: RISK_LEVEL_OPTIONS },
          { key: 'sourceType', label: 'sources', options: SOURCE_OPTIONS },
        ]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/actions/detail/?id=${row.id}`)}
          emptyTitle="No improvement actions match"
          columns={[
            { key: 'title', header: 'Action', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {ACTION_SOURCE_LABELS[row.sourceType]}{row.sourceReference ? ` · ${row.sourceReference}` : ''}</div></> },
            { key: 'home', header: 'Care home', render: (row) => row.careHomeName },
            { key: 'priority', header: 'Priority', render: (row) => <StatusFrom map={RISK_LEVEL_TONES} value={row.priority} /> },
            { key: 'owner', header: 'Owner', render: (row) => row.ownerName ?? <span className="muted">Not assigned</span> },
            { key: 'due', header: 'Due', render: (row) => <span className={row.isOverdue ? 'tone-r' : undefined}>{describeDue(row.dueDate)}</span> },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={ACTION_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {raising ? <RaiseActionPanel onClose={() => setRaising(false)} onRaised={(created) => router.push(`/actions/detail/?id=${created.id}`)} /> : null}
    </>
  );
}
