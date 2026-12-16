'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { CorrectiveActionSummary, LessonSourceGroup } from '@growthplug-care/shared-types';
import { ACTION_STATUS_TONES, DataTable, ListToolbar, PageHeader, Paginator, RISK_LEVEL_TONES, Select, StatusFrom, describeDue, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { ACTION_CENTER_SUBTITLE, ACTION_LIST_COPY, ACTION_VIEW_OPTIONS, ACTION_VIEW_QUERIES } from '../../constants/actions';
import { ACTION_SOURCE_LABELS } from '../../constants/cqc-ui';
import { ACTION_STATUS_OPTIONS, RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';
import { LessonPanel } from '../compliance/LessonPanel';
import { RaiseActionPanel } from './RaiseActionPanel';

const VIEW_PARAMS = ['mine', 'open', 'unassigned', 'overdue', 'dueToday'] as const;
const FINISHED = ['CLOSED', 'CANCELLED', 'VERIFIED', 'SUBMITTED'];

/** One action list for every Action Center tab; each tab shows the actions raised from one part of Compliance. Needs a Suspense boundary. */
export function ActionsList({ sourceGroup }: { sourceGroup?: Exclude<LessonSourceGroup, 'OTHER'> }) {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canRaise = usePermission('correctiveAction:create');
  const [raising, setRaising] = useState(false);
  const [lessonFor, setLessonFor] = useState<CorrectiveActionSummary | null>(null);
  // A dashboard tile such as "Overdue" arrives as ?overdue=true; turn it into the matching view.
  const initialView = VIEW_PARAMS.find((name) => params.get(name) === 'true') ?? (params.get('status') === 'SUBMITTED' ? 'verification' : '');
  const [view, setView] = useState<string>(initialView);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: view === 'verification' ? '' : (params.get('status') ?? ''), priority: '', careHomeId: careHomeContext });
  const query = useMemo(() => ({ ...filters, ...ACTION_VIEW_QUERIES[view], ...(sourceGroup ? { sourceGroup } : {}), ...(params.get('sourceId') ? { sourceId: params.get('sourceId') as string } : {}) }), [filters, view, sourceGroup, params]);
  const list = usePaginatedList<CorrectiveActionSummary>((request) => services.actions.list(request), query);
  const copy = ACTION_LIST_COPY[sourceGroup ?? 'ALL'];

  return (
    <>
      <PageHeader
        title={copy.title}
        subtitle={ACTION_CENTER_SUBTITLE}
        actions={canRaise ? <button type="button" className="btn primary" onClick={() => setRaising(true)}>＋ Raise an action</button> : undefined}
      />
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search actions…"
          filters={[{ key: 'status', label: 'statuses', options: ACTION_STATUS_OPTIONS }, { key: 'priority', label: 'priorities', options: RISK_LEVEL_OPTIONS }]}
        >
          <Select aria-label="Which actions" value={view} onChange={(event) => setView(event.target.value)} style={{ width: 'auto' }}>
            {ACTION_VIEW_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/actions/detail/?id=${row.id}`)}
          emptyTitle="No actions to show"
          emptyHint={copy.empty}
          columns={[
            { key: 'title', header: 'Action', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.careHomeName} · {ACTION_SOURCE_LABELS[row.sourceType] ?? row.sourceType}{row.sourceReference ? ` ${row.sourceReference}` : ''}</div></> },
            { key: 'owner', header: 'Owner', render: (row) => row.ownerName ?? <span className="muted">Needs an owner</span> },
            { key: 'priority', header: 'Priority', render: (row) => <StatusFrom map={RISK_LEVEL_TONES} value={row.priority} /> },
            { key: 'due', header: 'Due', render: (row) => <span className={row.isOverdue ? 'tone-r' : undefined}>{FINISHED.includes(row.status) ? formatDate(row.dueDate) : describeDue(row.dueDate)}<div className="cell-sub">{formatDate(row.dueDate)}</div></span> },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={ACTION_STATUS_TONES} value={row.status} /> },
            { key: 'lesson', header: '', render: (row) => <button type="button" className="btn small" onClick={(event) => { event.stopPropagation(); setLessonFor(row); }}>＋ Lesson learned</button> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {raising ? <RaiseActionPanel onClose={() => setRaising(false)} onRaised={(created) => router.push(`/actions/detail/?id=${created.id}`)} /> : null}
      {lessonFor ? <LessonPanel action={lessonFor} onClose={() => setLessonFor(null)} onSaved={() => router.push('/compliance/lessons/')} /> : null}
    </>
  );
}
