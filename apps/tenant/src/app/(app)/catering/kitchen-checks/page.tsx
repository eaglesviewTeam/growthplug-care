'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { KITCHEN_CHECK_LABELS, type KitchenCheckView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { CateringTabs } from '../../../../components/catering/CateringTabs';
import { KitchenCheckPanel } from '../../../../components/catering/KitchenCheckPanel';
import { KITCHEN_CHECK_OPTIONS, KITCHEN_PASS_TONES } from '../../../../constants/catering';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

function KitchenChecksView() {
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canRecord = usePermission('catering:create');
  const [values, setValues] = useState<Record<string, string>>({ search: '', checkType: '', passed: params.get('passed') ?? '' });
  const filters = useMemo(() => ({ ...values, careHomeId: careHomeContext }), [values, careHomeContext]);
  const list = usePaginatedList<KitchenCheckView>((query) => services.catering.kitchenChecks(query), filters);

  return (
    <>
      <PageHeader title="Kitchen checks" subtitle="Fridge, freezer and hot-holding temperatures and the daily opening and closing checks." />
      <CateringTabs />
      {canRecord ? <KitchenCheckPanel onRecorded={list.reload} /> : null}
      <div className="card flush">
        <ListToolbar values={values} onChange={setValues} searchPlaceholder="Search by equipment or notes…" filters={[{ key: 'checkType', label: 'checks', options: KITCHEN_CHECK_OPTIONS }, { key: 'passed', label: 'results', options: [{ value: 'true', label: 'Passed' }, { value: 'false', label: 'Failed' }] }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="No checks recorded"
          emptyHint="Checks you record appear here."
          columns={[
            { key: 'check', header: 'Check', render: (row) => <><div className="cell-title">{KITCHEN_CHECK_LABELS[row.checkType]}</div><div className="cell-sub">{row.careHomeName}{row.equipment ? ` · ${row.equipment}` : ''}</div></> },
            { key: 'reading', header: 'Reading', render: (row) => (row.valueNumber === null ? <span className="muted">–</span> : <strong>{row.valueNumber} °C</strong>) },
            { key: 'result', header: 'Result', render: (row) => <StatusFrom map={KITCHEN_PASS_TONES} value={String(row.passed)} /> },
            { key: 'when', header: 'When', render: (row) => <>{formatDateTime(row.recordedAt)}<div className="cell-sub">{row.recordedByName ?? ''}</div></> },
            { key: 'action', header: 'What was done', render: (row) => row.correctiveAction ?? <span className="muted">–</span> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}

export default function KitchenChecksPage() {
  return (
    <Suspense fallback={null}>
      <KitchenChecksView />
    </Suspense>
  );
}
