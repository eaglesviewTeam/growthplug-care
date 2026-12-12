'use client';

import { useEffect, useState } from 'react';
import type { StaffDailyRecord } from '@growthplug-care/shared-types';
import { DataTable, PageHeader, TextField, formatDateTime } from '@growthplug-care/shared-ui';
import { PersonAvatar } from '../../../../components/PersonAvatar';
import { isoDay } from '../../../../lib/care-dates';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

const timeOf = (value: string | null) => (value ? formatDateTime(value) : '–');

/** For a day, what each member of staff recorded: care activities, residents seen and doses given. */
export default function DailyRecordsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [date, setDate] = useState(() => isoDay(new Date()));
  const [rows, setRows] = useState<StaffDailyRecord[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setRows(null);
    services.careDaily.dailyRecords({ date, ...(careHomeId ? { careHomeId } : {}) }).then((result) => { setRows(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, [date, careHomeId]);

  return (
    <>
      <PageHeader title="Daily records" subtitle="What each member of staff recorded on the day: care activities, the residents they saw and the doses they gave." actions={<TextField label="Day" type="date" value={date} onChange={(value) => value && setDate(value)} />} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="card flush">
        <DataTable
          loading={!rows && !error}
          rows={rows ?? []}
          rowKey={(row) => row.staffId}
          emptyTitle="Nothing was recorded on this day"
          columns={[
            { key: 'staff', header: 'Staff member', render: (row) => <div className="person-cell"><PersonAvatar userId={row.staffId} name={row.staffName} /><div className="cell-title">{row.staffName}</div></div> },
            { key: 'done', header: 'Activities done', render: (row) => row.activitiesDone },
            { key: 'missed', header: 'Not done or refused', render: (row) => <>{row.activitiesNotDone + row.activitiesRefused}{row.activitiesRefused ? <div className="cell-sub">{row.activitiesRefused} refused</div> : null}</> },
            { key: 'residents', header: 'Residents seen', render: (row) => row.residents },
            { key: 'doses', header: 'Doses recorded', render: (row) => row.dosesRecorded },
            { key: 'times', header: 'First and last record', render: (row) => <>{timeOf(row.firstRecordedAt)}<div className="cell-sub">{timeOf(row.lastRecordedAt)}</div></> },
          ]}
        />
      </div>
    </>
  );
}
