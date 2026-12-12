'use client';

import { useState } from 'react';
import { STAFF_CHECK_LABELS, STAFF_CHECK_TYPES, type StaffCheckRow, type StaffCheckType } from '@growthplug-care/shared-types';
import { DataTable, PageHeader, Paginator, StatusFrom, usePaginatedList } from '@growthplug-care/shared-ui';
import { SaveCheckPanel } from '../../../../components/workforce/SaveCheckPanel';
import { STAFF_CHECK_TONES } from '../../../../constants/staff-checks';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** Who has had which pre-employment checks. Choose a cell to record or update one. */
export default function StaffChecksPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canRecord = usePermission('workforce:create');
  const canView = usePermission('workforce:view');
  const [open, setOpen] = useState<{ row: StaffCheckRow; checkType: StaffCheckType } | null>(null);
  const list = usePaginatedList<StaffCheckRow>((query) => services.workforce.checks(query), { careHomeId });
  if (!canView) return <div className="card empty"><strong>You do not have access to staff checks.</strong></div>;
  return (
    <>
      <PageHeader title="Pre-employment checks" subtitle="Identity, right to work, DBS, references and the rest, for every member of staff." />
      <div className="card flush">
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.userId}
          emptyTitle="No staff to show"
          columns={[
            { key: 'name', header: 'Staff', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.jobTitle ?? ''} {row.clearedCount}/{STAFF_CHECK_TYPES.length} cleared</div></> },
            ...STAFF_CHECK_TYPES.map((checkType) => ({
              key: checkType,
              header: STAFF_CHECK_LABELS[checkType],
              render: (row: StaffCheckRow) => {
                const check = row.checks.find((entry) => entry.checkType === checkType)!;
                const badge = <StatusFrom map={STAFF_CHECK_TONES} value={check.status} />;
                return canRecord ? <button type="button" className="btn small" aria-label={`${STAFF_CHECK_LABELS[checkType]} for ${row.name}`} onClick={() => setOpen({ row, checkType })}>{badge}</button> : badge;
              },
            })),
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {open ? <SaveCheckPanel userId={open.row.userId} personName={open.row.name} checkType={open.checkType} current={open.row.checks.find((entry) => entry.checkType === open.checkType)!} onClose={() => setOpen(null)} onSaved={list.reload} /> : null}
    </>
  );
}
