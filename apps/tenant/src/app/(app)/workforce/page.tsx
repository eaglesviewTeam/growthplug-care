'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { DepartmentView, WorkforceRow, WorkforceStats } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, ListToolbar, PageHeader, Paginator, StatusFrom, usePaginatedList } from '@growthplug-care/shared-ui';
import { PersonAvatar } from '../../../components/PersonAvatar';
import { BulkRecordPanel } from '../../../components/workforce/BulkRecordPanel';
import { DATED_STATE_TONES, EMPLOYMENT_STATUS_LABELS, EMPLOYMENT_STATUS_OPTIONS, WORKFORCE_STATE_OPTIONS, WORKFORCE_STATE_TONES } from '../../../constants/workforce';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { useCareHomeStore } from '../../../store/care-home.store';

/** Who works here and whether their training, registration and reviews are in date. Account details stay in Administration. */
export default function WorkforcePage() {
  const router = useRouter();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('workforce:view');
  const canRecord = usePermission('workforce:create');
  const [departments, setDepartments] = useState<DepartmentView[]>([]);
  const [stats, setStats] = useState<WorkforceStats | null>(null);
  const [recording, setRecording] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', complianceState: '', departmentId: '', careHomeId: careHomeContext });
  const list = usePaginatedList<WorkforceRow>((query) => services.workforce.list(query), filters);

  useEffect(() => {
    if (!canView) return;
    services.departments.list(OPTIONS_QUERY).then((result) => setDepartments(result.data)).catch(() => undefined);
    services.workforce.stats().then(setStats).catch(() => undefined);
  }, [canView]);

  if (!canView) return <div className="card empty"><strong>You can see your own training here.</strong><p>Open “My training” for what you need to complete.</p></div>;

  return (
    <>
      <PageHeader
        title="Staff directory"
        subtitle="Training, registrations, competencies, supervision and appraisal for every member of staff."
        actions={canRecord ? <button type="button" className="btn primary" onClick={() => setRecording(true)}>＋ Record training for several people</button> : undefined}
      />
      {stats ? (
        <div className="grid kpis" style={{ marginBottom: '1rem' }}>
          <KpiCard label="Training in date" value={`${stats.trainingCompliancePercent}%`} tone={stats.trainingCompliancePercent >= 90 ? 'g' : stats.trainingCompliancePercent >= 70 ? 'a' : 'r'} detail={`${stats.staffCount} staff`} />
          <KpiCard label="Expired" value={stats.expired} tone={stats.expired ? 'r' : 'g'} detail="courses past their date" href="/workforce/outstanding/?kind=TRAINING" />
          <KpiCard label="Not done" value={stats.missing} tone={stats.missing ? 'r' : 'g'} detail="required, never completed" href="/workforce/outstanding/?kind=TRAINING" />
          <KpiCard label="Expiring soon" value={stats.expiring} tone={stats.expiring ? 'a' : 'g'} detail="within 30 days" href="/workforce/outstanding/?kind=TRAINING" />
          <KpiCard label="Registrations to renew" value={stats.registrationsExpiring} tone={stats.registrationsExpiring ? 'a' : 'g'} detail="due or lapsed" href="/workforce/outstanding/?kind=REGISTRATION" />
          <KpiCard label="Reviews overdue" value={stats.reviewsOverdue} tone={stats.reviewsOverdue ? 'r' : 'g'} detail="supervision or appraisal" href="/workforce/outstanding/" />
        </div>
      ) : null}
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search by name, job title or employee ID…"
          filters={[
            { key: 'complianceState', label: 'compliance states', options: WORKFORCE_STATE_OPTIONS },
            { key: 'status', label: 'employment statuses', options: EMPLOYMENT_STATUS_OPTIONS },
            { key: 'departmentId', label: 'departments', options: departments.map((department) => ({ value: department.id, label: department.name })) },
          ]}
        />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/workforce/detail/?id=${row.id}`)}
          emptyTitle="No staff to show"
          emptyHint="Staff appear here once they have been invited in Administration."
          columns={[
            { key: 'person', header: 'Person', render: (row) => <div className="person-cell"><PersonAvatar userId={row.id} name={row.name} /><div><div className="cell-title">{row.name}</div><div className="cell-sub">{row.jobTitle ?? 'No job title'}{row.employeeId ? ` · ${row.employeeId}` : ''}</div></div></div> },
            { key: 'homes', header: 'Home', render: (row) => (row.homes.length ? row.homes.map((home) => home.name).join(', ') : <span className="muted">Group level</span>) },
            { key: 'training', header: 'Training', render: (row) => <><strong>{row.trainingCompliancePercent}%</strong><div className="cell-sub">{row.requiredCount ? `${row.expired} expired · ${row.missing} not done · ${row.expiring} expiring` : 'None required'}</div></> },
            { key: 'registration', header: 'Registration', render: (row) => <StatusFrom map={DATED_STATE_TONES} value={row.registrationState} /> },
            { key: 'reviews', header: 'Supervision / appraisal', render: (row) => <><div><span className="cell-sub">Supervision </span><StatusFrom map={DATED_STATE_TONES} value={row.supervisionState} /></div><div><span className="cell-sub">Appraisal </span><StatusFrom map={DATED_STATE_TONES} value={row.appraisalState} /></div></> },
            { key: 'state', header: 'Overall', render: (row) => <><StatusFrom map={WORKFORCE_STATE_TONES} value={row.state} />{row.employmentStatus !== 'ACTIVE' ? <div className="cell-sub">{EMPLOYMENT_STATUS_LABELS[row.employmentStatus]}</div> : null}</> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {recording ? <BulkRecordPanel onClose={() => setRecording(false)} onRecorded={list.reload} /> : null}
    </>
  );
}
