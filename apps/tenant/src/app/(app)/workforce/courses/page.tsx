'use client';

import { useState } from 'react';
import type { TrainingCourseView } from '@growthplug-care/shared-types';
import { ConfirmDialog, DataTable, ListToolbar, PageHeader, Paginator, StatusBadge, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { CoursePanel } from '../../../../components/workforce/CoursePanel';
import { services } from '../../../../lib/api';
import { useOrganisationPermission, usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { TRAINING_TABS, type TrainingTab } from '../../../../constants/training';

const describeAudience = (course: TrainingCourseView) => {
  const { audience } = course;
  if (audience.allStaff) return 'All staff';
  const parts = [audience.jobTitles?.length ? `${audience.jobTitles.length} job title(s)` : '', audience.departmentIds?.length ? `${audience.departmentIds.length} department(s)` : '', audience.roleKeys?.length ? `${audience.roleKeys.length} role(s)` : '', audience.careHomeIds?.length ? `${audience.careHomeIds.length} home(s)` : ''].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Nobody yet';
};

export default function CoursesPage() {
  const canView = usePermission('workforce:view');
  const canConfigure = useOrganisationPermission('workforce:configure');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', active: '' });
  const [editing, setEditing] = useState<TrainingCourseView | 'new' | null>(null);
  const [retiring, setRetiring] = useState<TrainingCourseView | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [tab, setTab] = useState<TrainingTab>('courses');
  const list = usePaginatedList<TrainingCourseView>((query) => services.workforce.courses(query), filters);

  async function retire() {
    if (!retiring) return;
    try {
      await services.workforce.removeCourse(retiring.id);
      toast('Course retired. Its history is kept.');
      setRetiring(null);
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  async function sync() {
    setSyncing(true);
    try {
      const result = await services.workforce.sync();
      toast(result.configured ? `Synced: ${result.created} added, ${result.updated} updated, ${result.skipped} skipped.` : 'BudLearn is not connected yet, so nothing was fetched.');
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setSyncing(false);
    }
  }

  if (!canView && !canConfigure) return <div className="card empty"><strong>You do not have access to the course list.</strong></div>;

  return (
    <>
      <PageHeader
        title="Training"
        subtitle="What training exists, how long it lasts and who needs it."
        actions={canConfigure && tab === 'courses' ? <button type="button" className="btn primary" onClick={() => setEditing('new')}>＋ New course</button> : undefined}
      />
      <div className="tabs" role="tablist">
        {TRAINING_TABS.filter((option) => option.value === 'courses' || canConfigure).map((option) => <button key={option.value} type="button" role="tab" aria-selected={tab === option.value} className={tab === option.value ? 'on' : undefined} onClick={() => setTab(option.value)}>{option.label}</button>)}
      </div>
      {tab === 'sync' ? (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>BudLearn</h3>
          <p className="muted">Bring in the courses and completions held in BudLearn. Courses that already exist are updated, not duplicated.</p>
          <button type="button" className="btn primary" onClick={sync} disabled={syncing}>{syncing ? 'Syncing…' : 'Sync from BudLearn'}</button>
        </div>
      ) : null}
      {tab === 'courses' ? <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by name or code…" filters={[{ key: 'active', label: 'courses', options: [{ value: 'true', label: 'In use' }, { value: 'false', label: 'Retired' }] }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={canConfigure ? (row) => setEditing(row) : undefined}
          emptyTitle="No courses yet"
          emptyHint={canConfigure ? 'Add the courses your staff must keep in date.' : undefined}
          columns={[
            { key: 'course', header: 'Course', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.code}{row.category ? ` · ${row.category}` : ''}</div></> },
            { key: 'valid', header: 'Valid for', render: (row) => (row.validityMonths ? `${row.validityMonths} months` : 'Never expires') },
            { key: 'audience', header: 'Who needs it', render: (row) => <>{describeAudience(row)}<div className="cell-sub">{row.requiredCount} people now</div></> },
            { key: 'state', header: 'State', render: (row) => <StatusBadge tone={row.isActive ? 'g' : 'n'}>{row.isActive ? (row.isMandatory ? 'Mandatory' : 'Optional') : 'Retired'}</StatusBadge> },
            ...(canConfigure ? [{ key: 'actions', header: '', render: (row: TrainingCourseView) => (row.isActive ? <button type="button" className="btn small" onClick={(event) => { event.stopPropagation(); setRetiring(row); }}>Retire</button> : null) }] : []),
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div> : null}
      {editing ? <CoursePanel course={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={list.reload} /> : null}
      <ConfirmDialog open={!!retiring} title="Retire this course?" message="People will no longer be asked to complete it. Existing completions stay on record." confirmLabel="Retire" danger onConfirm={retire} onCancel={() => setRetiring(null)} />
    </>
  );
}
