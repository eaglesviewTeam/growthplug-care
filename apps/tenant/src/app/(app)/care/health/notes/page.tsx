'use client';

import { useCallback, useEffect, useState } from 'react';
import { CARE_NOTE_CATEGORY_LABELS } from '@growthplug-care/shared-types';
import type { CareNoteView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, formatDateTime } from '@growthplug-care/shared-ui';
import { CareNotePanel } from '../../../../../components/care/health/CareNotePanel';
import { CARE_NOTE_CATEGORY_OPTIONS } from '../../../../../constants/resident-health';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';
import { PersonLabel } from '../../../../../components/PersonLabel';

/** Notes written about how residents are, newest first. A note cannot be changed once saved. */
export default function CareNotesPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canWrite = usePermission('clinical:create');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', category: '' });
  const [rows, setRows] = useState<CareNoteView[] | null>(null);
  const [error, setError] = useState('');
  const [writing, setWriting] = useState(false);

  const load = useCallback(() => {
    services.careHealth.notes({ ...(careHomeId ? { careHomeId } : {}), ...(filters['category'] ? { category: filters['category'] } : {}) }).then((result) => { setRows(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, [careHomeId, filters]);
  useEffect(load, [load]);

  const search = (filters['search'] ?? '').trim().toLowerCase();
  const shown = (rows ?? []).filter((row) => !search || row.residentName.toLowerCase().includes(search) || row.body.toLowerCase().includes(search));
  return (
    <>
      <PageHeader title="Care notes" subtitle="How residents have been, in carers' own words." actions={canWrite ? <button type="button" className="btn primary" onClick={() => setWriting(true)}>＋ Write a note</button> : undefined} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by resident or wording…" filters={[{ key: 'category', label: 'kinds of note', options: CARE_NOTE_CATEGORY_OPTIONS }]} />
        <DataTable
          loading={!rows && !error}
          rows={shown}
          rowKey={(row) => row.id}
          emptyTitle="No notes yet"
          columns={[
            { key: 'resident', header: 'Resident', render: (row) => <><div className="cell-title">{row.residentName}</div><div className="cell-sub">{CARE_NOTE_CATEGORY_LABELS[row.category]}</div></> },
            { key: 'note', header: 'Note', render: (row) => <span style={{ whiteSpace: 'pre-wrap' }}>{row.body}</span> },
            { key: 'who', header: 'Written', render: (row) => <><PersonLabel userId={row.recordedById} name={row.recordedByName} /><div className="cell-sub">{formatDateTime(row.recordedAt)}</div></> },
          ]}
        />
      </div>
      {writing ? <CareNotePanel careHomeId={careHomeId} onClose={() => setWriting(false)} onSaved={load} /> : null}
    </>
  );
}
