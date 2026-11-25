'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { formatPounds, type BusinessStats } from '@growthplug-care/shared-types';
import { KpiCard, PageHeader } from '@growthplug-care/shared-ui';
import { BudgetsTab } from '../../../components/business/BudgetsTab';
import { ContractsTab } from '../../../components/business/ContractsTab';
import { FinanceOverviewTab } from '../../../components/business/FinanceOverviewTab';
import { ItAssetsTab } from '../../../components/business/ItAssetsTab';
import { LicencesTab } from '../../../components/business/LicencesTab';
import { BUSINESS_TABS } from '../../../constants/business';
import type { BusinessTab } from '../../../interfaces/business.interface';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';

function BusinessView() {
  const params = useSearchParams();
  const canView = usePermission('business:view');
  const [stats, setStats] = useState<BusinessStats | null>(null);
  const requested = params.get('tab') as BusinessTab | null;
  const current = BUSINESS_TABS.find((tab) => tab.key === requested)?.key ?? 'overview';

  useEffect(() => {
    if (canView) services.business.stats().then(setStats).catch(() => undefined);
  }, [canView]);

  if (!canView) return <div className="card empty"><strong>You do not have access to business finance and IT.</strong></div>;

  return (
    <>
      <PageHeader title="Finance & IT" subtitle="Budgets, contracts, licences and IT equipment, with the dates you must not miss." />
      {stats ? (
        <div className="grid kpis">
          <KpiCard label="Spent this year" value={formatPounds(stats.ytdSpend)} detail="across the budgets you can see" href="/business/?tab=overview" />
          <KpiCard label="Over budget" value={stats.overBudgetCategories} tone={stats.overBudgetCategories ? 'r' : 'g'} detail="headings above their budget" href="/business/?tab=budgets" />
          <KpiCard label="Contracts ending" value={stats.contractsExpiring} tone={stats.contractsExpiring ? 'a' : 'g'} detail="within 90 days" href="/business/?tab=contracts" />
          <KpiCard label="Licences renewing" value={stats.licencesRenewing} tone={stats.licencesRenewing ? 'a' : 'g'} detail="within 60 days or overdue" href="/business/?tab=licences" />
        </div>
      ) : null}
      <nav className="tabs" aria-label="Finance and IT sections">
        {BUSINESS_TABS.map((tab) => (
          <Link key={tab.key} href={`/business/?tab=${tab.key}`} className={tab.key === current ? 'on' : undefined} aria-current={tab.key === current ? 'page' : undefined}>{tab.label}</Link>
        ))}
      </nav>
      {current === 'overview' ? <FinanceOverviewTab /> : null}
      {current === 'budgets' ? <BudgetsTab /> : null}
      {current === 'contracts' ? <ContractsTab /> : null}
      {current === 'licences' ? <LicencesTab /> : null}
      {current === 'it' ? <ItAssetsTab /> : null}
    </>
  );
}

export default function BusinessPage() {
  return (
    <Suspense fallback={null}>
      <BusinessView />
    </Suspense>
  );
}
