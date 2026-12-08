'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { AuditSummary, AuditType } from '@growthplug-care/shared-types';
import { AUDIT_RESULT_TONES, AUDIT_STATUS_TONES, DataTable, ListToolbar, PageHeader, Paginator, RISK_LEVEL_TONES, Select, StatusFrom, describeDue, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { AUDIT_LIST_COPY, AUDIT_TYPE_LABELS } from '../../constants/audits';
import { AUDIT_STATUS_OPTIONS } from '../../constants/list-filters';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';
import { SchedulePanel } from './SchedulePanel';

/** One audit list for the three Audits tabs: everything, internal only, or external only. Needs a Suspense boundary. */
export function AuditsList({ auditType }: { auditType?: AuditType }) {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canSchedule = usePermission('audit:create');
  const [scheduling, setScheduling] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: params.get('status') ?? '', overdue: params.get('overdue') ?? '', mine: params.get('mine') ?? '', careHomeId: careHomeContext, auditType: auditType ?? '' });
  const list = usePaginatedList<AuditSummary>((query) => services.audits.list(query), filters);
  const copy = AUDIT_LIST_COPY[auditType ?? 'ALL'];

  return (
    <>
      <PageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        actions={<><Link href="/audits/templates/" className="btn">Templates</Link>{canSchedule ? <button type="button" className="btn primary" onClick={() => setScheduling(true)}>＋ {copy.schedule}</button> : null}</>}
      />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search audits…" filters={[{ key: 'status', label: 'statuses', options: AUDIT_STATUS_OPTIONS }]}>
          <Select aria-label="Whose audits" value={filters['mine']} onChange={(event) => setFilters({ ...filters, mine: event.target.value })} style={{ width: 'auto' }}>
            <option value="">All audits I can see</option>
            <option value="true">Only mine to carry out</option>
          </Select>
          {filters['overdue'] === 'true' ? <button type="button" className="btn small" onClick={() => setFilters({ ...filters, overdue: '' })}>Overdue only ✕</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/audits/detail/?id=${row.id}`)}
          emptyTitle="No audits to show"
          emptyHint={canSchedule ? 'Schedule one to get started.' : undefined}
          columns={[
            { key: 'title', header: 'Audit', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.careHomeName}{row.externalBody ? ` · ${row.externalBody}` : ''}</div></> },
            ...(auditType ? [] : [{ key: 'type', header: 'Type', render: (row: AuditSummary) => AUDIT_TYPE_LABELS[row.auditType] }]),
            { key: 'auditor', header: 'Auditor', render: (row) => row.auditorName },
            { key: 'priority', header: 'Priority', render: (row) => <StatusFrom map={RISK_LEVEL_TONES} value={row.priority} /> },
            { key: 'due', header: 'Due', render: (row) => <span className={row.isOverdue ? 'tone-r' : undefined}>{['APPROVED', 'CANCELLED', 'SUBMITTED'].includes(row.status) ? formatDate(row.dueDate) : describeDue(row.dueDate)}<div className="cell-sub">{formatDate(row.dueDate)}</div></span> },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={AUDIT_STATUS_TONES} value={row.status} /> },
            { key: 'score', header: 'Score', render: (row) => (row.score === null ? '—' : <span className="row" style={{ gap: '.4rem' }}><strong>{row.score}%</strong>{row.result ? <StatusFrom map={AUDIT_RESULT_TONES} value={row.result} /> : null}</span>) },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {scheduling ? <SchedulePanel auditType={auditType} onClose={() => setScheduling(false)} onScheduled={list.reload} /> : null}
    </>
  );
}
