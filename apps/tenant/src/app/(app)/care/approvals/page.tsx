'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CARE_APPROVAL_KINDS, CARE_APPROVAL_KIND_LABELS, type CareApprovalItem, type CareApprovalKind } from '@growthplug-care/shared-types';
import { CheckboxField, DataTable, PageHeader, Paginator, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { ApprovalPopup, approvalTarget } from '../../../../components/care/ApprovalPopup';
import { EmergingReviews } from '../../../../components/care/EmergingReviews';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function CareApprovalsPage() {
  const router = useRouter();
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canConfigure = usePermission('clinical:configure', careHomeId || undefined);
  const [kind, setKind] = useState<CareApprovalKind>('FORM');
  const [emerging, setEmerging] = useState(false);
  const [opened, setOpened] = useState<ReturnType<typeof approvalTarget>>(null);
  const [selfApproval, setSelfApproval] = useState<boolean | null>(null);
  const list = usePaginatedList<CareApprovalItem>((query) => services.careApprovals.queue({ ...query, kind }), { kind, careHomeId });

  useEffect(() => {
    setSelfApproval(null);
    if (careHomeId && canConfigure) services.careApprovals.settings(careHomeId).then((settings) => setSelfApproval(settings.allowCarePlanSelfApproval)).catch(() => undefined);
  }, [careHomeId, canConfigure]);

  async function toggle(value: boolean) {
    try {
      setSelfApproval((await services.careApprovals.saveSettings(careHomeId, value)).allowCarePlanSelfApproval);
      toast('Saved.');
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <>
      <PageHeader title="Care approvals" subtitle="Changes waiting for a manager, and plans due their monthly review." />
      <div className="tabs" role="tablist">
        {CARE_APPROVAL_KINDS.map((value) => <button key={value} type="button" role="tab" aria-selected={kind === value} className={kind === value ? 'on' : undefined} onClick={() => { setKind(value); setEmerging(false); }}>{CARE_APPROVAL_KIND_LABELS[value]}</button>)}
        <button type="button" role="tab" aria-selected={emerging} className={emerging ? 'on' : undefined} onClick={() => setEmerging(true)}>Emerging reviews</button>
      </div>
      {emerging ? <EmergingReviews /> : null}
      {!emerging ? <div className="card flush">
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => { const target = approvalTarget(row.link); if (target) setOpened(target); else router.push(row.link); }}
          emptyTitle="Nothing is waiting"
          columns={[
            { key: 'resident', header: 'Resident', render: (row) => <><div className="cell-title">{row.residentName}</div><div className="cell-sub">{row.careHomeName}</div></> },
            { key: 'title', header: 'What', render: (row) => row.title },
            { key: 'who', header: 'From', render: (row) => row.requestedByName },
            { key: 'date', header: kind === 'MONTHLY_REVIEW' ? 'Review date' : 'Since', render: (row) => formatDate(row.requestedAt) },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div> : null}
      {opened ? <ApprovalPopup target={opened} onClose={() => setOpened(null)} onChanged={list.reload} /> : null}
      {selfApproval !== null && !emerging ? (
        <div className="card" style={{ marginTop: '1rem' }}>
          <CheckboxField label="In this home, a manager may approve a care plan they wrote themselves" checked={selfApproval} onChange={toggle} />
          <p className="muted small-text">Off by default, so a second person checks every plan.</p>
        </div>
      ) : null}
    </>
  );
}
