'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { ProcurementStats } from '@growthplug-care/shared-types';
import { KpiCard, PageHeader } from '@growthplug-care/shared-ui';
import { OrdersTab } from '../../../components/procurement/OrdersTab';
import { RequestsTab } from '../../../components/procurement/RequestsTab';
import { SpendTab } from '../../../components/procurement/SpendTab';
import { SuppliersTab } from '../../../components/procurement/SuppliersTab';
import { PROCUREMENT_TABS } from '../../../constants/procurement';
import type { ProcurementTab } from '../../../interfaces/procurement.interface';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';

function ProcurementView() {
  const params = useSearchParams();
  const canView = usePermission('procurement:view');
  const canCreate = usePermission('procurement:create');
  const canApprove = usePermission('procurement:approve');
  const [stats, setStats] = useState<ProcurementStats | null>(null);

  const visible = PROCUREMENT_TABS.filter((tab) => {
    if (tab.key === 'requests') return canView || canCreate;
    if (tab.key === 'approvals') return canApprove;
    return canView;
  });
  const requested = params.get('tab') as ProcurementTab | null;
  const current = visible.find((tab) => tab.key === requested)?.key ?? visible[0]?.key;

  useEffect(() => {
    if (canView) services.procurement.stats().then(setStats).catch(() => undefined);
  }, [canView]);

  if (!visible.length) return <div className="card empty"><strong>You do not have access to procurement.</strong><p>Ask an administrator if you need to raise purchase requests.</p></div>;

  return (
    <>
      <PageHeader title="Procurement" subtitle="Ask for what the home needs, get it approved, order it and check it arrives." />
      {stats ? (
        <div className="grid kpis">
          <KpiCard label="To approve" value={stats.pendingApprovals} tone={stats.pendingApprovals ? 'b' : undefined} detail="requests waiting for you" href="/procurement/?tab=approvals" />
          <KpiCard label="Open orders" value={stats.openOrders} detail="not yet fully delivered" href="/procurement/?tab=orders" />
          <KpiCard label="Late deliveries" value={stats.overdueDeliveries} tone={stats.overdueDeliveries ? 'r' : 'g'} detail="past the expected date" href="/procurement/?tab=orders&delivery=OVERDUE" />
          <KpiCard label="Received this month" value={new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(stats.spendThisMonth)} detail="goods that have arrived" href="/procurement/?tab=spend" />
        </div>
      ) : null}
      <nav className="tabs" aria-label="Procurement sections">
        {visible.map((tab) => (
          <Link key={tab.key} href={`/procurement/?tab=${tab.key}`} className={tab.key === current ? 'on' : undefined} aria-current={tab.key === current ? 'page' : undefined}>{tab.label}</Link>
        ))}
      </nav>
      {current === 'requests' ? <RequestsTab queue={false} /> : null}
      {current === 'approvals' ? <RequestsTab queue /> : null}
      {current === 'orders' ? <OrdersTab initialDelivery={params.get('delivery') ?? ''} /> : null}
      {current === 'suppliers' ? <SuppliersTab /> : null}
      {current === 'spend' ? <SpendTab /> : null}
    </>
  );
}

export default function ProcurementPage() {
  return (
    <Suspense fallback={null}>
      <ProcurementView />
    </Suspense>
  );
}
