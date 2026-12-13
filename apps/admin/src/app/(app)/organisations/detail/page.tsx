'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { SUBSCRIPTION_PACKAGES, type PlatformOrganisationDetail } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, PageHeader, SelectField, StatusBadge, formatDate, formatDateTime, humanise, toast } from '@growthplug-care/shared-ui';
import { ACCOUNT_STATUS_TONES, ORGANISATION_STATUS_TONES } from '../../../../constants/platform-tones';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

const PACKAGE_OPTIONS = SUBSCRIPTION_PACKAGES.map((value) => ({ value, label: humanise(value) }));

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [detail, setDetail] = useState<PlatformOrganisationDetail | null>(null);
  const [problem, setProblem] = useState('');
  const load = useCallback(() => {
    if (!id) return setProblem('No organisation was chosen.');
    services.platform.organisation(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
  }, [id]);
  useEffect(load, [load]);

  async function run(action: () => Promise<unknown>, done: string) {
    try {
      await action();
      toast(done);
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card"><p className="error-text">{problem}</p><Link href="/organisations/">Back to organisations</Link></div>;
  if (!detail) return <div className="skeleton" style={{ height: 160 }} />;
  const { organisation, usage } = detail;
  return (
    <>
      <PageHeader
        title={organisation.legalName}
        subtitle={`${organisation.contactEmail} · created ${formatDate(organisation.createdAt)}`}
        actions={
          organisation.status === 'ACTIVE'
            ? <button type="button" className="btn" onClick={() => run(() => services.platform.setOrganisationStatus(id, 'SUSPENDED'), 'Organisation suspended.')}>Suspend</button>
            : <button type="button" className="btn primary" onClick={() => run(() => services.platform.setOrganisationStatus(id, 'ACTIVE'), 'Organisation reactivated.')}>Reactivate</button>
        }
      />
      <p><Link href="/organisations/">← All organisations</Link> <StatusBadge tone={ORGANISATION_STATUS_TONES[organisation.status] ?? 'n'}>{humanise(organisation.status)}</StatusBadge></p>
      <div className="grid kpis compact">
        <KpiCard label="Care homes" value={usage.homes} />
        <KpiCard label="Users" value={usage.users} detail={`${usage.activeUsers} active`} />
        <KpiCard label="Residents" value={usage.residents} />
      </div>
      <div className="card">
        <h3>Package</h3>
        <SelectField
          label="Subscription package"
          value={organisation.subscriptionPackage}
          options={PACKAGE_OPTIONS}
          onChange={(value) => run(() => services.platform.setOrganisationPackage(id, value), 'Package changed.')}
          hint="Changing the package also resets the modules this organisation can use."
        />
        <p className="muted small-text">Modules: {organisation.enabledModules.length ? organisation.enabledModules.map(humanise).join(', ') : 'none'}</p>
      </div>
      <div className="card flush">
        <h3 style={{ padding: '1rem 1.2rem 0' }}>Care homes</h3>
        <DataTable
          rows={detail.homes}
          rowKey={(row) => row.id}
          emptyTitle="No care homes yet"
          columns={[
            { key: 'name', header: 'Home', render: (row) => row.name },
            { key: 'status', header: 'Status', render: (row) => humanise(row.operatingStatus) },
            { key: 'residents', header: 'Residents', render: (row) => row.residents },
            { key: 'staff', header: 'Staff assigned', render: (row) => row.staff },
          ]}
        />
      </div>
      <div className="card flush">
        <h3 style={{ padding: '1rem 1.2rem 0' }}>Administrators</h3>
        <DataTable
          rows={detail.administrators}
          rowKey={(row) => row.id}
          emptyTitle="No administrators"
          columns={[
            { key: 'name', header: 'Name', render: (row) => <><div className="cell-title">{row.displayName}</div><div className="cell-sub">{row.email}</div></> },
            { key: 'status', header: 'Account', render: (row) => <StatusBadge tone={ACCOUNT_STATUS_TONES[row.accountStatus] ?? 'n'}>{humanise(row.accountStatus)}</StatusBadge> },
            { key: 'login', header: 'Last sign-in', render: (row) => (row.lastLoginAt ? formatDateTime(row.lastLoginAt) : 'Never') },
            {
              key: 'actions',
              header: '',
              render: (row) => row.accountStatus === 'ACTIVE' ? null : <button type="button" className="btn small" onClick={() => run(() => services.platform.resendAdministratorInvitation(id, row.id), 'Invitation sent.')}>Resend invitation</button>,
            },
          ]}
        />
      </div>
    </>
  );
}

export default function OrganisationDetailPage() {
  return <Suspense fallback={<div className="skeleton" style={{ height: 160 }} />}><DetailView /></Suspense>;
}
