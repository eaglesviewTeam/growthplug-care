'use client';

import Link from 'next/link';
import { Fragment, useEffect, useState } from 'react';
import { CARE_PLAN_STATUS_LABELS, type CarePlanStatus, type CarePlanUsage } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';
import type { CarePlanUsageViewProps } from '../../interfaces/care-plan-usage.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** Each kind of care plan, how many residents it is used for, and who wrote and next reviews each one. */
export function CarePlanUsageView({ careHomeId }: CarePlanUsageViewProps) {
  const [groups, setGroups] = useState<CarePlanUsage[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState('');

  useEffect(() => {
    setGroups(null);
    services.care.plans.usage(careHomeId || undefined).then((result) => { setGroups(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, [careHomeId]);

  if (error) return <div className="alert r" role="alert">{error}</div>;
  if (!groups) return <div className="card empty">Loading…</div>;
  if (!groups.length) return <div className="card empty"><strong>No care plans yet</strong></div>;
  return (
    <div className="card flush">
      <table className="table">
        <thead><tr><th>Care plan</th><th>Area of care</th><th>Residents</th><th /></tr></thead>
        <tbody>
          {groups.map((group) => {
            const key = `${group.domain}|${group.title}`;
            return (
              <Fragment key={key}>
                <tr>
                  <td className="cell-title">{group.title}</td>
                  <td>{group.domain}</td>
                  <td>{group.residentCount}</td>
                  <td><button type="button" className="btn small" onClick={() => setOpen(open === key ? '' : key)}>{open === key ? 'Hide' : 'Show who'}</button></td>
                </tr>
                {open === key ? (
                  <tr>
                    <td colSpan={4}>
                      {group.residents.map((resident) => (
                        <div key={resident.planId} className="small-text" style={{ padding: '.25rem 0' }}>
                          <Link href={`/care/plans/detail/?id=${resident.planId}`}><strong>{resident.residentName}</strong></Link> ({resident.residentReference}) · {CARE_PLAN_STATUS_LABELS[resident.status as CarePlanStatus] ?? resident.status} · written by {resident.authorName} · {resident.reviewDate ? `next review ${formatDate(resident.reviewDate)}` : 'no review date'}
                        </div>
                      ))}
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
