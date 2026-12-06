'use client';

import { useState } from 'react';
import type { TimesheetView } from '@growthplug-care/shared-types';
import { ListToolbar, PageHeader, Paginator, TextField, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { saveFile } from '../../../../components/assets/saveFile';
import { RotaTabs } from '../../../../components/rota/RotaTabs';
import { TimesheetPanel } from '../../../../components/rota/TimesheetPanel';
import { TimesheetTable } from '../../../../components/rota/TimesheetTable';
import { TIMESHEET_STATUS_OPTIONS } from '../../../../constants/rota';
import { services } from '../../../../lib/api';
import { rotaRange, stepRange } from '../../../../lib/rota-range';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function TimesheetsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canVerify = usePermission('timesheet:edit', careHomeId || undefined);
  const canApprove = usePermission('timesheet:approve', careHomeId || undefined);
  const canExport = usePermission('timesheet:export', careHomeId || undefined);
  const [anchor, setAnchor] = useState(() => new Date().toISOString().slice(0, 10));
  const [filters, setFilters] = useState<Record<string, string>>({ status: '' });
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState<TimesheetView | null>(null);
  const range = rotaRange('week', anchor);
  const list = usePaginatedList<TimesheetView>((query) => services.timesheets.list(query), { ...filters, ...range, careHomeId });

  async function run(action: () => Promise<string>) {
    try {
      toast(await action());
      setSelected([]);
      list.reload();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  const bulk = (action: string) => run(async () => {
    const result = await services.timesheets.decide({ ids: selected, action });
    return result.skipped.length ? `${result.done} done. Left: ${result.skipped.slice(0, 3).join(' ')}` : `${result.done} done.`;
  });
  const exportPayroll = () => run(async () => {
    const result = await services.timesheets.exportPayroll({ careHomeId, ...range });
    saveFile(new Blob([result.content], { type: 'text/csv;charset=utf-8' }), result.fileName);
    return `${result.timesheets} timesheets exported.`;
  });

  return (
    <>
      <PageHeader
        title="Timesheets"
        subtitle={`Week of ${range.from}. Verify, decide overtime, approve, then export to payroll.`}
        actions={<>{canVerify ? <button type="button" className="btn" disabled={!careHomeId} onClick={() => run(async () => `${(await services.timesheets.generate({ careHomeId, ...range })).updated} timesheets updated.`)}>Update from rota</button> : null}{canExport ? <button type="button" className="btn primary" disabled={!careHomeId} onClick={exportPayroll}>Export approved</button> : null}</>}
      />
      <RotaTabs />
      <div className="card row">
        <TextField label="Week containing" type="date" value={anchor} onChange={(value) => value && setAnchor(value)} />
        <button type="button" className="btn" onClick={() => setAnchor(stepRange('week', anchor, -1))}>Earlier</button>
        <button type="button" className="btn" onClick={() => setAnchor(stepRange('week', anchor, 1))}>Later</button>
      </div>
      <ListToolbar values={filters} onChange={setFilters} filters={[{ key: 'status', label: 'statuses', options: TIMESHEET_STATUS_OPTIONS }]} />
      {selected.length ? <div className="row" style={{ marginBottom: '0.5rem' }}><span>{selected.length} selected</span>{canVerify ? <button type="button" className="btn" onClick={() => bulk('VERIFY')}>Verify</button> : null}{canApprove ? <button type="button" className="btn primary" onClick={() => bulk('APPROVE')}>Approve</button> : null}</div> : null}
      <div className="card flush">
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <TimesheetTable rows={list.rows} loading={list.loading} showPerson selected={selected} onToggle={canVerify ? (id) => setSelected((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id])) : undefined} onOpen={setOpen} />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {open ? <TimesheetPanel timesheet={open} own={false} onClose={() => setOpen(null)} onSaved={list.reload} /> : null}
    </>
  );
}
