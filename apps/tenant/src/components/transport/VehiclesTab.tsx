'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { VehicleSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { ROADWORTHINESS_OPTIONS, ROADWORTHINESS_TONES, VEHICLE_STATUS_OPTIONS, VEHICLE_STATUS_TONES } from '../../constants/transport';
import { services } from '../../lib/api';
import { useCareHomeStore } from '../../store/care-home.store';

/** Every vehicle with whether its papers are in order and when it was last inspected. */
export function VehiclesTab({ reloadKey }: { reloadKey: number }) {
  const router = useRouter();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', roadworthiness: '', inspectionOverdue: '', careHomeId: careHomeContext });
  const list = usePaginatedList<VehicleSummary>((query) => services.transport.vehicles(query), { ...filters, reloadKey: String(reloadKey) });

  return (
    <div className="card flush">
      <ListToolbar
        values={filters}
        onChange={setFilters}
        searchPlaceholder="Search by registration or make…"
        filters={[
          { key: 'status', label: 'states', options: VEHICLE_STATUS_OPTIONS },
          { key: 'roadworthiness', label: 'papers', options: ROADWORTHINESS_OPTIONS },
        ]}
      >
        <Select aria-label="Inspections" value={filters['inspectionOverdue']} onChange={(event) => setFilters({ ...filters, inspectionOverdue: event.target.value })} style={{ width: 'auto' }}>
          <option value="">Any inspection state</option>
          <option value="true">Inspection overdue</option>
        </Select>
      </ListToolbar>
      {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        onRowClick={(row) => router.push(`/transport/detail/?id=${row.id}`)}
        emptyTitle="No vehicles to show"
        emptyHint="Add each vehicle so its MOT, tax and insurance dates are tracked."
        columns={[
          { key: 'vehicle', header: 'Vehicle', render: (row) => <><div className="cell-title">{row.registration}</div><div className="cell-sub">{[row.make, row.modelName].filter(Boolean).join(' ') || row.vehicleType} · {row.careHomeName}</div></> },
          { key: 'seats', header: 'Seats', render: (row) => <>{row.seats}{row.wheelchairSpaces ? <div className="cell-sub">{row.wheelchairSpaces} wheelchair</div> : null}</> },
          { key: 'papers', header: 'Papers', render: (row) => <StatusFrom map={ROADWORTHINESS_TONES} value={row.roadworthiness} /> },
          { key: 'inspection', header: 'Last inspected', render: (row) => <>{row.lastInspectionAt ? formatDate(row.lastInspectionAt) : <span className="muted">Never</span>}{row.lastInspectionPassed === false ? <div className="cell-sub">Failed</div> : null}{row.inspectionOverdue ? <div className="cell-sub"><strong>Inspection overdue</strong></div> : null}</> },
          { key: 'status', header: 'State', render: (row) => <StatusFrom map={VEHICLE_STATUS_TONES} value={row.status} /> },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
    </div>
  );
}
