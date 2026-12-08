'use client';

import { useState } from 'react';
import { formatPounds, type LicenceView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { LICENCE_STATE_TONES, LICENCE_STATUS_OPTIONS, LICENCE_STATUS_TONES } from '../../constants/business';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';
import { LicencePanel } from './LicencePanel';

export function LicencesTab() {
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('business:create');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', renewing: '', careHomeId: careHomeContext });
  const [open, setOpen] = useState<LicenceView | 'new' | null>(null);
  const list = usePaginatedList<LicenceView>((query) => services.business.licences(query), filters);

  return (
    <>
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search licences…" filters={[{ key: 'status', label: 'statuses', options: LICENCE_STATUS_OPTIONS }]}>
          <Select aria-label="Renewal" value={filters['renewing']} onChange={(event) => setFilters({ ...filters, renewing: event.target.value })} style={{ width: 'auto' }}>
            <option value="">All licences</option>
            <option value="true">Renewing within 60 days</option>
          </Select>
          {canCreate ? <button type="button" className="btn primary" onClick={() => setOpen('new')}>＋ Add a licence</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => setOpen(row)}
          emptyTitle="No licences to show"
          emptyHint={canCreate ? 'Add your software and service licences to be reminded before they renew.' : undefined}
          columns={[
            { key: 'name', header: 'Licence', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.vendor ?? 'Vendor not recorded'} · {row.careHomeName ?? 'Whole organisation'}</div></> },
            { key: 'seats', header: 'Seats', render: (row) => <>{row.seatsUsed} of {row.seats}<div className="cell-sub">{row.utilisationPercent}% in use{row.utilisationPercent > 100 ? ' (over)' : ''}</div></> },
            { key: 'cost', header: 'Cost a year', render: (row) => (row.annualCost === null ? <span className="muted">Not set</span> : formatPounds(row.annualCost)) },
            { key: 'renews', header: 'Renews', render: (row) => (row.renewalDate ? <>{formatDate(row.renewalDate)}<div className="cell-sub">{row.renewalState === 'OK' ? '' : <StatusFrom map={LICENCE_STATE_TONES} value={row.renewalState} />}</div></> : <span className="muted">Not set</span>) },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={LICENCE_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {open ? <LicencePanel licence={open === 'new' ? undefined : open} onClose={() => setOpen(null)} onSaved={list.reload} /> : null}
    </>
  );
}
