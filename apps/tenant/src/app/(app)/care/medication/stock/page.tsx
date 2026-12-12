'use client';

import { useCallback, useEffect, useState } from 'react';
import type { MedicationStockView } from '@growthplug-care/shared-types';
import { DataTable, PageHeader } from '@growthplug-care/shared-ui';
import { StartStockPanel } from '../../../../../components/care/medication/StartStockPanel';
import { StockPanel } from '../../../../../components/care/medication/StockPanel';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';

/** How much of each medicine is in the home. Controlled drugs are counted by two people. */
export default function MedicationStockPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canConfigure = usePermission('medication:configure');
  const canRecord = usePermission('medication:create');
  const [rows, setRows] = useState<MedicationStockView[] | null>(null);
  const [error, setError] = useState('');
  const [controlledOnly, setControlledOnly] = useState(false);
  const [open, setOpen] = useState<MedicationStockView | null>(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(() => {
    services.careMedication.stock({ ...(careHomeId ? { careHomeId } : {}), ...(controlledOnly ? { controlledOnly: 'true' } : {}) }).then((result) => { setRows(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, [careHomeId, controlledOnly]);
  useEffect(load, [load]);

  return (
    <>
      <PageHeader title="Stock and controlled drugs" subtitle="What is in the home for each resident. Every change is kept in a record that cannot be edited." actions={canConfigure ? <button type="button" className="btn primary" onClick={() => setStarting(true)}>＋ Start keeping stock</button> : undefined} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="seg" role="group" aria-label="Which medicines">
        <button type="button" className={!controlledOnly ? 'on' : undefined} onClick={() => setControlledOnly(false)}>All medicines</button>
        <button type="button" className={controlledOnly ? 'on' : undefined} onClick={() => setControlledOnly(true)}>Controlled drugs</button>
      </div>
      <div className="card flush">
        <DataTable
          loading={!rows && !error}
          rows={rows ?? []}
          rowKey={(row) => row.id}
          emptyTitle="No stock is being kept yet"
          emptyHint={canConfigure ? 'Use “Start keeping stock” to count the first medicine.' : undefined}
          columns={[
            { key: 'medicine', header: 'Medicine', render: (row) => <><div className="cell-title">{row.medicationName}{row.isControlled ? <span className="badge r" style={{ marginLeft: '.4rem' }}>Controlled</span> : null}</div><div className="cell-sub">{row.residentName}{row.dose ? ` · ${row.dose}` : ''}</div></> },
            { key: 'quantity', header: 'In stock', render: (row) => <>{row.quantity} {row.unit}{row.isLow ? <span className="badge a" style={{ marginLeft: '.4rem' }}>Running low</span> : null}</> },
            { key: 'open', header: '', render: (row) => <button type="button" className="btn small" onClick={() => setOpen(row)}>{canRecord ? 'Count or update' : 'History'}</button> },
          ]}
        />
      </div>
      {open ? <StockPanel stock={open} onClose={() => setOpen(null)} onSaved={load} /> : null}
      {starting ? <StartStockPanel careHomeId={careHomeId} onClose={() => setStarting(false)} onSaved={load} /> : null}
    </>
  );
}
