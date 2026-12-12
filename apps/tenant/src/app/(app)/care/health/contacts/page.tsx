'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { ContactOverviewRow } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader } from '@growthplug-care/shared-ui';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';

/** Family and the other people to contact, across residents. Add or change a contact on the resident's own record. */
export default function ContactsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '' });
  const [rows, setRows] = useState<ContactOverviewRow[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    services.careHealth.contacts({ ...(careHomeId ? { careHomeId } : {}), ...(filters['search'] ? { search: filters['search'] } : {}) }).then((result) => { setRows(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, [careHomeId, filters]);

  return (
    <>
      <PageHeader title="Family and contacts" subtitle="Who to call about each resident. Add or change a contact on the resident's own record." />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by name or relationship…" />
        <DataTable
          loading={!rows && !error}
          rows={rows ?? []}
          rowKey={(row) => row.id}
          emptyTitle="No contacts recorded"
          columns={[
            { key: 'name', header: 'Contact', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.relationship ?? ''}</div></> },
            { key: 'resident', header: 'For resident', render: (row) => <Link href={`/residents/detail/?id=${row.residentId}`}>{row.residentName}</Link> },
            { key: 'reach', header: 'How to reach them', render: (row) => <>{row.phone ? <div><a href={`tel:${row.phone}`}>{row.phone}</a></div> : null}{row.email ? <div className="cell-sub"><a href={`mailto:${row.email}`}>{row.email}</a></div> : null}{!row.phone && !row.email ? <span className="muted">No details</span> : null}</> },
            { key: 'roles', header: '', render: (row) => <span className="row" style={{ gap: '.3rem', flexWrap: 'wrap' }}>{row.isNextOfKin ? <span className="badge b">Next of kin</span> : null}{row.isEmergencyContact ? <span className="badge r">Emergency</span> : null}{row.hasLastingPowerOfAttorney ? <span className="badge a">Power of attorney</span> : null}</span> },
          ]}
        />
      </div>
    </>
  );
}
