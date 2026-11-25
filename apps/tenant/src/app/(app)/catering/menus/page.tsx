'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import type { MenuSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { CateringTabs } from '../../../../components/catering/CateringTabs';
import { MenuPanel } from '../../../../components/catering/MenuPanel';
import { MENU_STATUS_OPTIONS, MENU_STATUS_TONES } from '../../../../constants/catering';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

function MenusView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('catering:create');
  const [creating, setCreating] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({ search: '', status: params.get('status') ?? '' });
  const filters = useMemo(() => ({ ...values, careHomeId: careHomeContext }), [values, careHomeContext]);
  const list = usePaginatedList<MenuSummary>((query) => services.catering.menus(query), filters);

  return (
    <>
      <PageHeader title="Menus" subtitle="Draft a menu, add the dishes with their allergens, then publish it. A new published menu replaces the old one." actions={canCreate ? <button type="button" className="btn primary" onClick={() => setCreating(true)}>＋ New menu</button> : undefined} />
      <CateringTabs />
      <div className="card flush">
        <ListToolbar values={values} onChange={setValues} searchPlaceholder="Search menus…" filters={[{ key: 'status', label: 'statuses', options: MENU_STATUS_OPTIONS }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/catering/menus/detail/?id=${row.id}`)}
          emptyTitle="No menus yet"
          emptyHint={canCreate ? 'Use “New menu” to start one.' : undefined}
          columns={[
            { key: 'menu', header: 'Menu', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.careHomeName} · {row.cycleWeeks} week{row.cycleWeeks === 1 ? '' : 's'} · {row.itemCount} dishes</div></> },
            { key: 'from', header: 'Runs from', render: (row) => formatDate(row.startDate) },
            { key: 'to', header: 'Until', render: (row) => (row.endDate ? formatDate(row.endDate) : <span className="muted">No end date</span>) },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={MENU_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {creating ? <MenuPanel onClose={() => setCreating(false)} onCreated={(menu) => router.push(`/catering/menus/detail/?id=${menu.id}`)} /> : null}
    </>
  );
}

export default function MenusPage() {
  return (
    <Suspense fallback={null}>
      <MenusView />
    </Suspense>
  );
}
