'use client';

import { formatMinutes } from '@growthplug-care/shared-types';
import { DataTable, StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { TIMESHEET_STATUS_TONES } from '../../constants/rota';
import type { TimesheetTableProps } from '../../interfaces/rota.interface';

export function TimesheetTable({ rows, loading, showPerson, selected, onToggle, onOpen }: TimesheetTableProps) {
  return (
    <DataTable
      loading={loading}
      rows={rows}
      rowKey={(row) => row.id}
      onRowClick={onOpen}
      emptyTitle="No timesheets to show"
      columns={[
        ...(onToggle ? [{ key: 'select', header: '', render: (row: (typeof rows)[number]) => <label className="row" style={{ minWidth: 44, minHeight: 44 }} onClick={(event) => event.stopPropagation()}><input type="checkbox" aria-label={`Select ${row.userName} ${row.workDate}`} checked={!!selected?.includes(row.id)} onChange={() => onToggle(row.id)} /></label> }] : []),
        { key: 'who', header: showPerson ? 'Who' : 'Date', render: (row) => <><div className="cell-title">{showPerson ? row.userName : formatDate(row.workDate)}</div><div className="cell-sub">{showPerson ? `${formatDate(row.workDate)} · ` : ''}{row.shiftStart}–{row.shiftEnd}</div></> },
        { key: 'scheduled', header: 'Planned', render: (row) => formatMinutes(row.scheduledMinutes) },
        { key: 'actual', header: 'Worked', render: (row) => (row.isAbsent ? 'Absent' : formatMinutes(row.actualMinutes)) },
        { key: 'payable', header: 'Payable', render: (row) => <><div>{formatMinutes(row.payableMinutes)}</div>{row.overtimeStatus === 'PENDING' ? <div className="cell-sub">Overtime to decide</div> : null}</> },
        { key: 'status', header: 'Status', render: (row) => <><StatusFrom map={TIMESHEET_STATUS_TONES} value={row.status} />{row.exportedAt ? <div className="cell-sub">Sent to payroll</div> : null}</> },
      ]}
    />
  );
}
