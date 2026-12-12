'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ReadingCategoryView } from '@growthplug-care/shared-types';
import { ConfirmDialog, DataTable, PageHeader, toast } from '@growthplug-care/shared-ui';
import { ReadingCategoryPanel } from '../../../../../components/care/ReadingCategoryPanel';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';

/** The kinds of reading this home records beyond the built-in ones, and the range each is expected to stay within. */
export default function ReadingCategoriesPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canConfigure = usePermission('clinical:configure', careHomeId || undefined);
  const [rows, setRows] = useState<ReadingCategoryView[]>([]);
  const [loading, setLoading] = useState(true);
  const [panel, setPanel] = useState<{ category?: ReadingCategoryView } | null>(null);
  const [removing, setRemoving] = useState<ReadingCategoryView | null>(null);
  const load = useCallback(() => services.care.readingCategories.list(careHomeId || undefined).then(setRows).catch(() => setRows([])).finally(() => setLoading(false)), [careHomeId]);
  useEffect(() => { load(); }, [load]);

  async function toggle(row: ReadingCategoryView) {
    try {
      setRows(await services.care.readingCategories.update(row.id, { isActive: !row.isActive }));
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }
  async function remove() {
    if (!removing) return;
    try {
      await services.care.readingCategories.remove(removing.id);
      load();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
    setRemoving(null);
  }

  return (
    <>
      <PageHeader title="Kinds of reading" subtitle="Add readings beyond the built-in ones, such as ketones or a skin check, and set the range that is usual." actions={canConfigure ? <button type="button" className="btn primary" onClick={() => setPanel({})}>Add a kind of reading</button> : undefined} />
      <div className="card flush">
        <DataTable
          loading={loading}
          rows={rows}
          rowKey={(row) => row.id}
          onRowClick={canConfigure ? (row) => setPanel({ category: row }) : undefined}
          emptyTitle="No extra kinds of reading"
          emptyHint={canConfigure ? 'The built-in readings (vitals, weight, fluids and so on) are always available.' : undefined}
          columns={[
            { key: 'name', header: 'Reading', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.careHomeName ?? 'Every care home'}</div></> },
            { key: 'kind', header: 'Kind', render: (row) => (row.isNumeric ? `Number${row.unit ? ` in ${row.unit}` : ''}` : 'Written note') },
            { key: 'range', header: 'Usual range', render: (row) => (row.isNumeric ? (row.normalMin !== null || row.normalMax !== null ? `${row.normalMin ?? 'any'} to ${row.normalMax ?? 'any'}` : 'Not set') : '') },
            { key: 'state', header: '', render: (row) => (row.isActive ? null : <span className="badge n">Switched off</span>) },
            { key: 'actions', header: '', render: (row) => (canConfigure ? <div className="row"><button type="button" className="btn small" onClick={(event) => { event.stopPropagation(); toggle(row); }}>{row.isActive ? 'Switch off' : 'Switch on'}</button><button type="button" className="btn small" onClick={(event) => { event.stopPropagation(); setRemoving(row); }}>Remove</button></div> : null) },
          ]}
        />
      </div>
      {panel ? <ReadingCategoryPanel category={panel.category} careHomeId={careHomeId} onClose={() => setPanel(null)} onSaved={load} /> : null}
      <ConfirmDialog open={!!removing} title="Remove this kind of reading?" message={removing ? `${removing.name} can no longer be recorded. Readings already saved keep their name.` : ''} confirmLabel="Remove" danger onConfirm={remove} onCancel={() => setRemoving(null)} />
    </>
  );
}
