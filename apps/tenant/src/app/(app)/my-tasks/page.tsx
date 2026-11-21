'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { TaskView } from '@growthplug-care/shared-types';
import {
  DataTable,
  ListToolbar,
  PageHeader,
  Paginator,
  StatusFrom,
  TASK_STATUS_TONES,
  describeDue,
  formatDate,
  toast,
  usePaginatedList,
} from '@growthplug-care/shared-ui';
import { NewTaskPanel } from '../../../components/tasks/NewTaskPanel';
import { TASK_STATUS_OPTIONS } from '../../../constants/list-filters';
import { taskLink } from '../../../lib/task-link';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { messageOf } from '../../../lib/validation';

function TasksView() {
  const router = useRouter();
  const params = useSearchParams();
  const canCreate = usePermission('task:create');
  const canSeeTeam = usePermission('task:assign');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', mine: 'true' });
  const [creating, setCreating] = useState(params.get('new') === '1');
  const list = usePaginatedList<TaskView>((query) => services.tasks.list(query), filters);

  useEffect(() => {
    if (params.get('new') === '1') setCreating(true);
  }, [params]);

  async function move(task: TaskView, status: string) {
    try {
      await services.tasks.setStatus(task.id, status);
      toast(status === 'COMPLETED' ? 'Marked as done. Thank you.' : 'Task updated.');
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="My tasks"
        subtitle="Everything that needs doing, with the most urgent first."
        actions={canCreate ? <button type="button" className="btn primary" onClick={() => setCreating(true)}>＋ Add a task</button> : null}
      />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search tasks…" filters={[{ key: 'status', label: 'statuses', options: TASK_STATUS_OPTIONS }]}>
          {canSeeTeam ? (
            <select aria-label="Whose tasks" value={filters['mine']} onChange={(event) => setFilters({ ...filters, mine: event.target.value })} style={{ width: 'auto' }}>
              <option value="true">Only mine</option>
              <option value="false">Everyone in my homes</option>
            </select>
          ) : null}
        </ListToolbar>
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="You are all caught up"
          emptyHint="New tasks will appear here as they are given to you."
          onRowClick={(row) => { const link = taskLink(row); if (link) router.push(link); }}
          columns={[
            { key: 'title', header: 'Task', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference}{row.careHomeName ? ` · ${row.careHomeName}` : ''}</div></> },
            { key: 'due', header: 'Due', render: (row) => <span className={row.isOverdue ? 'tone-r' : undefined}>{describeDue(row.dueDate)}<div className="cell-sub">{formatDate(row.dueDate)}</div></span> },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={TASK_STATUS_TONES} value={row.status} /> },
            {
              key: 'actions',
              header: '',
              render: (row) =>
                row.type === 'GENERAL' && (row.status === 'OPEN' || row.status === 'IN_PROGRESS') ? (
                  <div className="row" onClick={(event) => event.stopPropagation()}>
                    {row.status === 'OPEN' ? <button type="button" className="btn small" onClick={() => move(row, 'IN_PROGRESS')}>Start</button> : null}
                    <button type="button" className="btn small primary" onClick={() => move(row, 'COMPLETED')}>Mark done</button>
                  </div>
                ) : null,
            },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {creating ? <NewTaskPanel onClose={() => { setCreating(false); router.replace('/my-tasks/'); }} onCreated={list.reload} /> : null}
    </>
  );
}

export default function MyTasksPage() {
  return (
    <Suspense fallback={null}>
      <TasksView />
    </Suspense>
  );
}
