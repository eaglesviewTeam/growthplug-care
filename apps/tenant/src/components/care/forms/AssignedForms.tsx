'use client';

import { useEffect, useState } from 'react';
import { CARE_FORM_FREQUENCY_LABELS, type CareFormAssignmentView } from '@growthplug-care/shared-types';
import { ConfirmDialog, DataTable, ListToolbar, PageHeader, Paginator, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { ASSIGNMENT_COPY } from '../../../constants/care-form-assignments';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { messageOf } from '../../../lib/validation';
import { useCareHomeStore } from '../../../store/care-home.store';
import { AssignFormPanel } from './AssignFormPanel';

/** The forms assigned to residents or to staff. Each row opens to be changed, with its history. */
export function AssignedForms({ audience }: { audience: 'RESIDENT' | 'STAFF' }) {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canAssign = usePermission('clinical:assign', careHomeId || undefined);
  const copy = ASSIGNMENT_COPY[audience];
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', careHomeId });
  const [panel, setPanel] = useState<{ assignment?: CareFormAssignmentView } | null>(null);
  const [removing, setRemoving] = useState<CareFormAssignmentView | null>(null);
  const list = usePaginatedList<CareFormAssignmentView>((query) => services.careForms.assignments.list({ ...query, audience }), filters);
  useEffect(() => setFilters((current) => ({ ...current, careHomeId })), [careHomeId]);

  async function remove() {
    if (!removing) return;
    try {
      await services.careForms.assignments.remove(removing.id);
      toast('Removed.');
      list.reload();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
    setRemoving(null);
  }

  return (
    <>
      <PageHeader title={copy.title} subtitle={copy.lede} actions={canAssign ? <button type="button" className="btn primary" onClick={() => setPanel({})}>Assign a form</button> : undefined} />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by form…" />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={canAssign ? (row) => setPanel({ assignment: row }) : undefined}
          emptyTitle="No forms assigned yet"
          emptyHint={canAssign ? 'Use “Assign a form” to say which forms are filled in and how often.' : undefined}
          columns={[
            { key: 'form', header: 'Form', render: (row) => <><div className="cell-title">{row.formName}</div><div className="cell-sub">{row.careHomeName ?? 'Every care home'}</div></> },
            { key: 'who', header: audience === 'RESIDENT' ? 'Resident' : 'Staff', render: (row) => row.residentName ?? row.staffName ?? <span className="muted">{audience === 'RESIDENT' ? 'Every resident' : 'All staff'}</span> },
            { key: 'frequency', header: 'How often', render: (row) => CARE_FORM_FREQUENCY_LABELS[row.frequency] },
            { key: 'period', header: 'Period', render: (row) => (row.startsOn || row.endsOn ? `${row.startsOn ? formatDate(row.startsOn) : 'Now'} to ${row.endsOn ? formatDate(row.endsOn) : 'no end'}` : 'Indefinitely') },
            { key: 'state', header: '', render: (row) => <>{row.isActive ? null : <span className="badge n">Switched off</span>}{row.overridesEveryone ? <span className="badge b">Own setting</span> : null}</> },
            { key: 'actions', header: '', render: (row) => (canAssign ? <button type="button" className="btn small" onClick={(event) => { event.stopPropagation(); setRemoving(row); }}>Remove</button> : null) },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {panel ? <AssignFormPanel audience={audience} assignment={panel.assignment} careHomeId={careHomeId} onClose={() => setPanel(null)} onSaved={list.reload} /> : null}
      <ConfirmDialog open={!!removing} title="Remove this assignment?" message={removing ? `${removing.formName} will no longer be expected. Its history is kept.` : ''} confirmLabel="Remove" danger onConfirm={remove} onCancel={() => setRemoving(null)} />
    </>
  );
}
