'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { MedicationScheduleView } from '@growthplug-care/shared-types';
import { DataTable, PageHeader } from '@growthplug-care/shared-ui';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';

/** Every resident who has medicines to chart, with a way into each one's chart. */
export default function MedicationChartsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [schedules, setSchedules] = useState<MedicationScheduleView[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setSchedules(null);
    services.careMedication.schedules(careHomeId ? { careHomeId } : undefined).then((rows) => { setSchedules(rows); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, [careHomeId]);

  const residents = useMemo(() => {
    const byResident = new Map<string, { id: string; name: string; medicines: string[] }>();
    for (const row of schedules ?? []) {
      const entry = byResident.get(row.residentId) ?? { id: row.residentId, name: row.residentName, medicines: [] };
      entry.medicines.push(row.medicationName);
      byResident.set(row.residentId, entry);
    }
    return [...byResident.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [schedules]);

  return (
    <>
      <PageHeader title="Medication charts" subtitle="Choose a resident to see each dose due and what was done, day by day. Opening a chart is logged." />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="card flush">
        <DataTable
          loading={!schedules && !error}
          rows={residents}
          rowKey={(row) => row.id}
          emptyTitle="No resident has medicines with times set"
          emptyHint="Set times for a medicine on the Medicines list first."
          columns={[
            { key: 'resident', header: 'Resident', render: (row) => <div className="cell-title">{row.name}</div> },
            { key: 'medicines', header: 'Medicines', render: (row) => row.medicines.join(', ') },
            { key: 'open', header: '', render: (row) => <Link className="btn small" href={`/care/medication/chart/?id=${row.id}`}>Open chart</Link> },
          ]}
        />
      </div>
    </>
  );
}
