'use client';

import { useState } from 'react';
import type { UserView } from '@growthplug-care/shared-types';
import { ACCOUNT_STATUS_TONES, DataTable, ListToolbar, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { InviteUserPanel } from '../../../../components/administration/InviteUserPanel';
import { UserPanel } from '../../../../components/administration/UserPanel';
import { ACCOUNT_STATUS_OPTIONS } from '../../../../constants/list-filters';
import { PersonAvatar } from '../../../../components/PersonAvatar';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';

export default function UsersPage() {
  const canInvite = usePermission('user:create');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '' });
  const [inviting, setInviting] = useState(false);
  const [selected, setSelected] = useState<UserView | null>(null);
  const list = usePaginatedList<UserView>((query) => services.users.list(query), filters);

  return (
    <div className="card flush">
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search people…" filters={[{ key: 'status', label: 'accounts', options: ACCOUNT_STATUS_OPTIONS }]}>
        {canInvite ? <button type="button" className="btn primary" onClick={() => setInviting(true)}>＋ Invite someone</button> : null}
      </ListToolbar>
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        onRowClick={setSelected}
        emptyTitle="No people found"
        columns={[
          { key: 'name', header: 'Person', render: (row) => <div className="person-cell"><PersonAvatar userId={row.id} name={row.displayName} /><div><div className="cell-title">{row.displayName}</div><div className="cell-sub">{row.email}</div></div></div> },
          { key: 'job', header: 'Job title', render: (row) => row.jobTitle ?? '—' },
          { key: 'access', header: 'Access', render: (row) => row.assignments?.map((entry) => `${entry.roleName}${entry.careHomeName ? ` – ${entry.careHomeName}` : entry.regionName ? ` – ${entry.regionName}` : ''}`).join(', ') || '—' },
          { key: 'status', header: 'Account', render: (row) => <StatusFrom map={ACCOUNT_STATUS_TONES} value={row.accountStatus} /> },
          { key: 'seen', header: 'Last seen', render: (row) => formatDate(row.lastLoginAt) },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {inviting ? <InviteUserPanel onClose={() => setInviting(false)} onInvited={list.reload} /> : null}
      {selected ? <UserPanel key={selected.id} initial={selected} onClose={() => setSelected(null)} onChanged={list.reload} /> : null}
    </div>
  );
}
