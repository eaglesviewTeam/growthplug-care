'use client';

import { useState } from 'react';
import type { RotaShiftView } from '@growthplug-care/shared-types';
import { ListToolbar, PageHeader, Paginator, SelectField, TextField, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { ShiftList } from '../../../components/rota/ShiftList';
import { ShiftPanel } from '../../../components/rota/ShiftPanel';
import { ROTA_VIEW_OPTIONS, SHIFT_STATUS_OPTIONS, SHIFT_TYPE_OPTIONS } from '../../../constants/rota';
import type { RotaView } from '../../../interfaces/rota.interface';
import { services } from '../../../lib/api';
import { rotaRange, stepRange } from '../../../lib/rota-range';
import { usePermission } from '../../../lib/usePermission';
import { messageOf } from '../../../lib/validation';
import { useCareHomeStore } from '../../../store/care-home.store';

export default function RotaPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('rota:create', careHomeId || undefined);
  const canEdit = usePermission('rota:edit', careHomeId || undefined);
  const canPublish = usePermission('rota:approve', careHomeId || undefined);
  const [view, setView] = useState<RotaView>('week');
  const [anchor, setAnchor] = useState(() => new Date().toISOString().slice(0, 10));
  const [filters, setFilters] = useState<Record<string, string>>({ status: '', shiftType: '', unfilled: '' });
  const [panel, setPanel] = useState<{ shift?: RotaShiftView } | null>(null);
  const range = rotaRange(view, anchor);
  const list = usePaginatedList<RotaShiftView>((query) => services.rota.shifts({ ...query, limit: 100 }), { ...filters, ...range, careHomeId });

  async function publish() {
    try {
      const { published } = await services.rota.publish({ careHomeId, ...range });
      toast(published ? `${published} shifts published.` : 'There is nothing in draft for these dates.');
      list.reload();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Staff schedule"
        subtitle={`${formatDate(range.from)}${range.to !== range.from ? ` to ${formatDate(range.to)}` : ''}`}
        actions={<>{canPublish ? <button type="button" className="btn" onClick={publish} disabled={!careHomeId} title={careHomeId ? 'Makes the draft shifts on these dates visible to the staff they are for, and tells them.' : 'Choose a care home first'}>Publish these dates</button> : null}{canCreate ? <button type="button" className="btn primary" onClick={() => setPanel({})}>Add shifts</button> : null}</>}
      />
      <p className="muted small-text" style={{ margin: '0 0 .75rem' }}>New shifts start as drafts that only managers see. <strong>Publish these dates</strong> makes them visible to the staff they are for. {careHomeId ? '' : 'Showing every care home you can see; choose one to publish.'}</p>
      <div className="card row">
        <SelectField label="View" value={view} onChange={(value) => setView(value as RotaView)} options={ROTA_VIEW_OPTIONS} />
        <TextField label="Around" type="date" value={anchor} onChange={(value) => value && setAnchor(value)} />
        <button type="button" className="btn" onClick={() => setAnchor(stepRange(view, anchor, -1))}>Earlier</button>
        <button type="button" className="btn" onClick={() => setAnchor(stepRange(view, anchor, 1))}>Later</button>
      </div>
      <ListToolbar values={filters} onChange={setFilters} filters={[{ key: 'status', label: 'statuses', options: SHIFT_STATUS_OPTIONS }, { key: 'shiftType', label: 'types', options: SHIFT_TYPE_OPTIONS }, { key: 'unfilled', label: 'staffing', options: [{ value: 'true', label: 'Unfilled only' }] }]} />
      {list.error ? <div className="alert r" role="alert">{list.error}</div> : null}
      {!list.loading && !list.rows.length ? <div className="card empty"><strong>No shifts for these dates</strong></div> : null}
      <ShiftList rows={list.rows} showPerson onOpen={canEdit ? (shift) => setPanel({ shift }) : undefined} />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {panel ? <ShiftPanel careHomeId={careHomeId} shift={panel.shift} onClose={() => setPanel(null)} onSaved={list.reload} /> : null}
    </>
  );
}
