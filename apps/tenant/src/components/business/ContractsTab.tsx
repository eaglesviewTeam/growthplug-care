'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatPounds, type ContractView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { CONTRACT_MILESTONE_LABELS, CONTRACT_STATUS_OPTIONS, CONTRACT_STATUS_TONES } from '../../constants/business';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';
import { ContractPanel } from './ContractPanel';

export function ContractsTab() {
  const router = useRouter();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('business:create');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', expiring: '', careHomeId: careHomeContext });
  const [creating, setCreating] = useState(false);
  const list = usePaginatedList<ContractView>((query) => services.business.contracts(query), filters);

  return (
    <>
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search contracts…" filters={[{ key: 'status', label: 'statuses', options: CONTRACT_STATUS_OPTIONS }]}>
          <Select aria-label="Ending" value={filters['expiring']} onChange={(event) => setFilters({ ...filters, expiring: event.target.value })} style={{ width: 'auto' }}>
            <option value="">All contracts</option>
            <option value="true">Ending within 90 days</option>
          </Select>
          {canCreate ? <button type="button" className="btn primary" onClick={() => setCreating(true)}>＋ Add a contract</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/business/contracts/detail/?id=${row.id}`)}
          emptyTitle="No contracts to show"
          emptyHint={canCreate ? 'Add the contracts you hold, so notice dates are never missed.' : undefined}
          columns={[
            { key: 'contract', header: 'Contract', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.counterparty ?? row.supplierName ?? 'No supplier recorded'} · {row.careHomeName ?? 'Whole organisation'}</div></> },
            { key: 'ends', header: 'Term ends', render: (row) => (row.endDate || row.renewalDate ? formatDate(row.autoRenews && row.renewalDate ? row.renewalDate : (row.endDate ?? row.renewalDate)) : <span className="muted">No end date</span>) },
            { key: 'notice', header: 'Give notice by', render: (row) => (row.noticeByDate ? <>{formatDate(row.noticeByDate)}<div className="cell-sub">{row.milestone ? CONTRACT_MILESTONE_LABELS[row.milestone] : row.daysToNoticeBy !== null ? `${row.daysToNoticeBy} days to go` : ''}</div></> : <span className="muted">Not set</span>) },
            { key: 'value', header: 'Value', render: (row) => (row.value === null ? <span className="muted">Not set</span> : formatPounds(row.value)) },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={CONTRACT_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {creating ? <ContractPanel onClose={() => setCreating(false)} onSaved={(saved) => router.push(`/business/contracts/detail/?id=${saved.id}`)} /> : null}
    </>
  );
}
