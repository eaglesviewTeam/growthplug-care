'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { StaffWellbeingRow } from '@growthplug-care/shared-types';
import { DataTable, PageHeader, formatDate } from '@growthplug-care/shared-ui';
import { PersonAvatar } from '../../../../components/PersonAvatar';
import { WELLBEING_PAGE_HINT } from '../../../../constants/workforce';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** Absence over the last year and the wellbeing check-in, so a manager can see who may need a conversation. */
export default function AbsenceAndWellbeingPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [rows, setRows] = useState<StaffWellbeingRow[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setRows(null);
    services.workforce.wellbeing(careHomeId || undefined).then((result) => { setRows(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, [careHomeId]);

  return (
    <>
      <PageHeader title="Absence and wellbeing" subtitle="Approved absence over the last year and each person's latest wellbeing check-in." />
      <p className="muted small-text" style={{ margin: '0 0 .75rem' }}>{WELLBEING_PAGE_HINT}</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="card flush">
        <DataTable
          loading={!rows && !error}
          rows={rows ?? []}
          rowKey={(row) => row.userId}
          emptyTitle="No staff to show"
          columns={[
            { key: 'name', header: 'Staff member', render: (row) => <div className="person-cell"><PersonAvatar userId={row.userId} name={row.name} /><div><div className="cell-title"><Link href={`/workforce/detail/?id=${row.userId}`}>{row.name}</Link></div><div className="cell-sub">{row.jobTitle ?? ''}</div></div></div> },
            { key: 'episodes', header: 'Sickness absences', render: (row) => row.sicknessEpisodes },
            { key: 'days', header: 'Days absent', render: (row) => <>{row.absenceDays}{row.lastAbsenceEndedOn ? <div className="cell-sub">Last ended {formatDate(row.lastAbsenceEndedOn)}</div> : null}</> },
            { key: 'checkin', header: 'Last wellbeing check-in', render: (row) => (row.lastCheckInAt ? formatDate(row.lastCheckInAt) : <span className="muted">None yet</span>) },
            { key: 'flag', header: '', render: (row) => (row.needsAttention ? <span className="badge a">Worth a conversation</span> : null) },
          ]}
        />
      </div>
    </>
  );
}
