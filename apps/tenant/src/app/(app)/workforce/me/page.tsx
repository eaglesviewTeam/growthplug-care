'use client';

import { useEffect, useState } from 'react';
import type { MyTraining } from '@growthplug-care/shared-types';
import { DataTable, StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { TrainingBadgesCard } from '../../../../components/workforce/TrainingBadgesCard';
import { RequirementsTable } from '../../../../components/workforce/RequirementsTable';
import { DATED_STATE_TONES } from '../../../../constants/workforce';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

/** What the signed-in person needs to complete. Open to everyone: it only shows their own record. */
export default function MyTrainingPage() {
  const [data, setData] = useState<MyTraining | null>(null);

  useEffect(() => {
    services.workforce.me().then(setData).catch((error) => toast(messageOf(error), 'error'));
  }, []);

  if (!data) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;
  const todo = data.requirements.filter((entry) => entry.status !== 'COMPLIANT').length;

  return (
    <>
      <p className="muted" style={{ margin: '0 0 .75rem' }}>{todo ? `${todo} course${todo === 1 ? '' : 's'} need${todo === 1 ? 's' : ''} your attention. ${data.percent}% of what you need is in date.` : `Everything you need is in date (${data.percent}%).`}</p>
      <div className="stack">
        <TrainingBadgesCard records={data.records} />
        <div className="card flush"><RequirementsTable requirements={data.requirements} /></div>
        <div className="card">
          <h3>Supervision and appraisal</h3>
          <p style={{ margin: 0 }}>Next supervision: <strong>{data.nextSupervisionDue ? formatDate(data.nextSupervisionDue) : 'not yet recorded'}</strong> · Next appraisal: <strong>{data.nextAppraisalDue ? formatDate(data.nextAppraisalDue) : 'not yet recorded'}</strong></p>
        </div>
        {data.registrations.length ? (
          <div className="card flush">
            <DataTable
              rows={data.registrations}
              rowKey={(row) => row.id}
              columns={[
                { key: 'body', header: 'Professional registration', render: (row) => <><div className="cell-title">{row.body}</div><div className="cell-sub">{row.registrationNumber}</div></> },
                { key: 'expires', header: 'Expires', render: (row) => (row.expiresAt ? formatDate(row.expiresAt) : 'No expiry') },
                { key: 'state', header: 'State', render: (row) => <StatusFrom map={DATED_STATE_TONES} value={row.state} /> },
              ]}
            />
          </div>
        ) : null}
        <div className="card flush">
          <DataTable
            rows={data.records}
            rowKey={(row) => row.id}
            emptyTitle="No training recorded yet"
            columns={[
              { key: 'course', header: 'Completed training', render: (row) => <><div className="cell-title">{row.courseName}</div><div className="cell-sub">{row.courseCode}</div></> },
              { key: 'done', header: 'Completed', render: (row) => formatDate(row.completedAt) },
              { key: 'expires', header: 'Expires', render: (row) => (row.expiresAt ? formatDate(row.expiresAt) : 'No expiry') },
            ]}
          />
        </div>
      </div>
    </>
  );
}
