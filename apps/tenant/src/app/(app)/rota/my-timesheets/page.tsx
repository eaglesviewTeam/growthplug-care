'use client';

import { useState } from 'react';
import type { TimesheetView } from '@growthplug-care/shared-types';
import { ListToolbar, PageHeader, Paginator, usePaginatedList } from '@growthplug-care/shared-ui';
import { RotaTabs } from '../../../../components/rota/RotaTabs';
import { TimesheetPanel } from '../../../../components/rota/TimesheetPanel';
import { TimesheetTable } from '../../../../components/rota/TimesheetTable';
import { TIMESHEET_STATUS_OPTIONS } from '../../../../constants/rota';
import { services } from '../../../../lib/api';

export default function MyTimesheetsPage() {
  const [filters, setFilters] = useState<Record<string, string>>({ status: '' });
  const [open, setOpen] = useState<TimesheetView | null>(null);
  const list = usePaginatedList<TimesheetView>((query) => services.timesheets.mine(query), filters);

  return (
    <>
      <PageHeader title="My timesheets" subtitle="Check each one, explain any difference and submit it." />
      <RotaTabs />
      <ListToolbar values={filters} onChange={setFilters} filters={[{ key: 'status', label: 'statuses', options: TIMESHEET_STATUS_OPTIONS }]} />
      <div className="card flush">
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <TimesheetTable rows={list.rows} loading={list.loading} showPerson={false} onOpen={setOpen} />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {open ? <TimesheetPanel timesheet={open} own onClose={() => setOpen(null)} onSaved={list.reload} /> : null}
    </>
  );
}
