'use client';

import { useEffect, useMemo, useState } from 'react';
import type { RotaOverview } from '@growthplug-care/shared-types';
import { DataTable, formatDate } from '@growthplug-care/shared-ui';
import { RESOURCE_PLANNING_DAYS } from '../../constants/rota';
import { addDays, isoDay } from '../../lib/care-dates';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface PlanningDay { day: string; shifts: number; filled: number; unfilled: number; }

/** Looks ahead at the rota and shows, day by day, which shifts still have nobody on them. */
export function ResourcePlanningCard({ careHomeId }: { careHomeId: string }) {
  const [overview, setOverview] = useState<RotaOverview | null>(null);
  const [error, setError] = useState('');
  const from = useMemo(() => isoDay(new Date()), []);
  const to = addDays(from, RESOURCE_PLANNING_DAYS - 1);

  useEffect(() => {
    setOverview(null);
    services.rotaStaffing.overview({ from, to, careHomeId }).then((result) => { setOverview(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, [from, to, careHomeId]);

  const days = useMemo<PlanningDay[]>(() => {
    const byDay = new Map<string, PlanningDay>();
    for (let offset = 0; offset < RESOURCE_PLANNING_DAYS; offset += 1) {
      const day = addDays(from, offset);
      byDay.set(day, { day, shifts: 0, filled: 0, unfilled: 0 });
    }
    for (const shift of overview?.shifts ?? []) {
      const entry = byDay.get(shift.shiftDate.slice(0, 10));
      if (!entry) continue;
      entry.shifts += 1;
      if (shift.staffName) entry.filled += 1; else entry.unfilled += 1;
    }
    return [...byDay.values()];
  }, [overview, from]);

  return (
    <div className="card flush">
      <div style={{ padding: '1rem' }}>
        <strong>Next {RESOURCE_PLANNING_DAYS} days</strong>
        <p className="muted small-text" style={{ margin: '.25rem 0 0' }}>
          Shifts with nobody assigned need cover. {overview ? `${overview.unfilledShifts} unfilled, ${overview.absences} absences, ${overview.scheduledEmployees} of ${overview.employees} staff scheduled.` : ''}
        </p>
      </div>
      {error ? <div className="alert r" role="alert" style={{ margin: '0 1rem 1rem' }}>{error}</div> : null}
      <DataTable
        loading={!overview && !error}
        rows={days}
        rowKey={(row) => row.day}
        emptyTitle="Nothing planned"
        columns={[
          { key: 'day', header: 'Day', render: (row) => formatDate(row.day) },
          { key: 'shifts', header: 'Shifts', render: (row) => row.shifts },
          { key: 'filled', header: 'Covered', render: (row) => row.filled },
          { key: 'unfilled', header: 'Needs cover', render: (row) => (row.unfilled ? <span className="badge r">{row.unfilled}</span> : row.shifts ? <span className="badge g">Covered</span> : <span className="muted">No shifts</span>) },
        ]}
      />
    </div>
  );
}
