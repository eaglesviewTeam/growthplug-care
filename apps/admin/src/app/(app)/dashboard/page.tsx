'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { PlatformSummary } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, PageHeader, StatusBadge, formatDate, humanise } from '@growthplug-care/shared-ui';
import { ORGANISATION_STATUS_TONES } from '../../../constants/platform-tones';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

export default function DashboardPage() {
  const [summary, setSummary] = useState<PlatformSummary | null>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    services.platform.summary().then(setSummary).catch((error) => setProblem(messageOf(error)));
  }, []);

  if (problem) return <div className="card"><p className="error-text">{problem}</p></div>;
  return (
    <>
      <PageHeader title="Platform dashboard" subtitle="Everything running on GrowthPlug Care at a glance." />
      <div className="grid kpis compact">
        <KpiCard label="Organisations" value={summary?.organisations ?? '–'} href="/organisations/" />
        <KpiCard label="Care homes" value={summary?.homes ?? '–'} />
        <KpiCard label="Users" value={summary?.users ?? '–'} />
        <KpiCard label="Residents" value={summary?.residents ?? '–'} />
      </div>
      <div className="grid two">
        <div className="card">
          <h3>By status</h3>
          {(summary?.organisationsByStatus ?? []).map((row) => (
            <p key={row.label} className="row-between"><StatusBadge tone={ORGANISATION_STATUS_TONES[row.label] ?? 'n'}>{humanise(row.label)}</StatusBadge><strong>{row.count}</strong></p>
          ))}
        </div>
        <div className="card">
          <h3>By package</h3>
          {(summary?.organisationsByPackage ?? []).map((row) => (
            <p key={row.label} className="row-between"><span>{humanise(row.label)}</span><strong>{row.count}</strong></p>
          ))}
        </div>
      </div>
      <div className="card flush">
        <h3 style={{ padding: '1rem 1.2rem 0' }}>Newest organisations</h3>
        <DataTable
          loading={!summary}
          rows={summary?.recentOrganisations ?? []}
          rowKey={(row) => row.id}
          emptyTitle="No organisations yet"
          columns={[
            { key: 'name', header: 'Organisation', render: (row) => <Link href={`/organisations/detail/?id=${row.id}`}>{row.legalName}</Link> },
            { key: 'package', header: 'Package', render: (row) => humanise(row.subscriptionPackage) },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge tone={ORGANISATION_STATUS_TONES[row.status] ?? 'n'}>{humanise(row.status)}</StatusBadge> },
            { key: 'created', header: 'Created', render: (row) => formatDate(row.createdAt) },
          ]}
        />
      </div>
    </>
  );
}
