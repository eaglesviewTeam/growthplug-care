'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ImprovementPlanSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { GeneratePlanPanel } from '../../../../components/intelligence/GeneratePlanPanel';
import { IntelligenceTabs } from '../../../../components/intelligence/IntelligenceTabs';
import { PLAN_STATUS_OPTIONS, PLAN_TONES } from '../../../../constants/intelligence';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** Drafted, reviewed and tracked improvement plans. */
export default function ImprovementPlansPage() {
  const router = useRouter();
  const canView = usePermission('insight:view');
  const canCreate = usePermission('insight:create');
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const [generating, setGenerating] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', careHomeId: careHomeContext });
  const list = usePaginatedList<ImprovementPlanSummary>((query) => services.intelligence.plans.list(query), filters);

  if (!canView) return <div className="card empty"><strong>You do not have permission to see improvement plans.</strong></div>;

  return (
    <>
      <PageHeader title="Improvement plans" subtitle="Plans drafted from your own records. A person edits and approves each one, and actions are only raised when you choose." actions={canCreate ? <button type="button" className="btn primary" onClick={() => setGenerating(true)}>＋ Draft a plan</button> : undefined} />
      <IntelligenceTabs />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search plans…" filters={[{ key: 'status', label: 'statuses', options: PLAN_STATUS_OPTIONS }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/intelligence/plans/detail/?id=${row.id}`)}
          emptyTitle="No improvement plans yet"
          emptyHint={canCreate ? 'Use “Draft a plan” to start one.' : undefined}
          columns={[
            { key: 'plan', header: 'Plan', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.careHomeName ?? 'Whole group'}</div></> },
            { key: 'status', header: 'Stage', render: (row) => <StatusFrom map={PLAN_TONES} value={row.status} /> },
            { key: 'steps', header: 'Steps', render: (row) => `${row.stepsWithActions} of ${row.stepCount} have actions` },
            { key: 'progress', header: 'Actions closed', render: (row) => (row.actionsTotal ? `${row.actionsClosed} of ${row.actionsTotal}` : <span className="muted">None yet</span>) },
            { key: 'source', header: 'Written by', render: (row) => (row.provider === 'template' ? 'Template' : row.provider ? 'AI, then reviewed' : 'A person') },
            { key: 'target', header: 'Target', render: (row) => (row.targetDate ? formatDate(row.targetDate) : '—') },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {generating ? <GeneratePlanPanel onClose={() => setGenerating(false)} onCreated={(plan) => router.push(`/intelligence/plans/detail/?id=${plan.id}`)} /> : null}
    </>
  );
}
