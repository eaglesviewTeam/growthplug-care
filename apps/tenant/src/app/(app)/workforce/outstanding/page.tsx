'use client';

import Link from 'next/link';
import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { DepartmentView, OutstandingRow, WorkforceSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { OUTSTANDING_KIND_LABELS, OUTSTANDING_KIND_OPTIONS, OUTSTANDING_STATE_TONES } from '../../../../constants/workforce';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

function OutstandingView() {
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('workforce:view');
  const [departments, setDepartments] = useState<DepartmentView[]>([]);
  const [summary, setSummary] = useState<WorkforceSummary | null>(null);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', kind: params.get('kind') ?? '', departmentId: '', careHomeId: careHomeContext });
  const list = usePaginatedList<OutstandingRow>((query) => services.workforce.outstanding(query), filters);

  useEffect(() => {
    if (!canView) return;
    services.departments.list(OPTIONS_QUERY).then((result) => setDepartments(result.data)).catch(() => undefined);
  }, [canView]);
  useEffect(() => {
    if (canView) services.workforce.summary({ careHomeId: filters['careHomeId'] }).then(setSummary).catch(() => undefined);
  }, [canView, filters['careHomeId']]);

  if (!canView) return <div className="card empty"><strong>This view is for managers.</strong><p>Open “My training” to see what you need to complete.</p></div>;

  return (
    <>
      <PageHeader title="Outstanding requirements" subtitle="Everyone with training, a registration, a competency, supervision or appraisal that needs action." />
      {summary ? (
        <div className="grid two" style={{ marginBottom: '1rem' }}>
          <div className="card flush">
            <DataTable
              rows={summary.byCourse}
              rowKey={(row) => row.courseId}
              emptyTitle="No courses set up"
              columns={[
                { key: 'course', header: 'Course', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.required} required</div></> },
                { key: 'percent', header: 'In date', render: (row) => <strong>{row.percent}%</strong> },
                { key: 'gaps', header: 'Gaps', render: (row) => `${row.expired} expired · ${row.missing} not done` },
              ]}
            />
          </div>
          <div className="card flush">
            <DataTable
              rows={summary.byHome}
              rowKey={(row) => row.careHomeId}
              emptyTitle="No homes to show"
              columns={[
                { key: 'home', header: 'Care home', render: (row) => <><div className="cell-title">{row.careHomeName}</div><div className="cell-sub">{row.staffCount} staff</div></> },
                { key: 'percent', header: 'In date', render: (row) => <strong>{row.trainingCompliancePercent}%</strong> },
                { key: 'gaps', header: 'Gaps', render: (row) => `${row.expired} expired · ${row.missing} not done` },
              ]}
            />
          </div>
        </div>
      ) : null}
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search by name…"
          filters={[
            { key: 'kind', label: 'kinds of requirement', options: OUTSTANDING_KIND_OPTIONS },
            { key: 'departmentId', label: 'departments', options: departments.map((department) => ({ value: department.id, label: department.name })) },
          ]}
        />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="Nothing outstanding"
          emptyHint="Everyone in view is up to date."
          columns={[
            { key: 'person', header: 'Person', render: (row) => <><Link href={`/workforce/detail/?id=${row.id}`} className="cell-title">{row.name}</Link><div className="cell-sub">{row.jobTitle ?? 'No job title'}{row.homes.length ? ` · ${row.homes.map((home) => home.name).join(', ')}` : ''}</div></> },
            { key: 'manager', header: 'Manager', render: (row) => row.manager?.displayName ?? <span className="muted">None</span> },
            {
              key: 'items',
              header: 'What is outstanding',
              render: (row) => (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {row.items.map((item) => (
                    <li key={`${item.kind}-${item.label}`} style={{ padding: '2px 0' }}>
                      <StatusFrom map={OUTSTANDING_STATE_TONES} value={item.state} /> {OUTSTANDING_KIND_LABELS[item.kind]}: {item.label}{item.dueDate ? <span className="cell-sub"> · {formatDate(item.dueDate)}</span> : null}
                    </li>
                  ))}
                </ul>
              ),
            },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}

export default function OutstandingPage() {
  return (
    <Suspense fallback={null}>
      <OutstandingView />
    </Suspense>
  );
}
