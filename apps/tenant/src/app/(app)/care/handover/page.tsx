'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CareHandoverView } from '@growthplug-care/shared-types';
import { ListToolbar, PageHeader, Paginator, formatDateTime, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { HandoverPanel } from '../../../../components/care/daily/HandoverPanel';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';
import { PersonLabel } from '../../../../components/PersonLabel';

export default function HandoverPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canWrite = usePermission('clinical:create');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', unread: '', careHomeId });
  const [writing, setWriting] = useState(false);
  const list = usePaginatedList<CareHandoverView>((query) => services.rota.handovers(query), filters);
  useEffect(() => setFilters((current) => ({ ...current, careHomeId })), [careHomeId]);

  async function read(id: string) {
    try {
      await services.rota.readHandover(id);
      list.reload();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <>
      <PageHeader title="Shift handover" subtitle="What the outgoing shift recorded for the incoming one." actions={canWrite ? <button type="button" className="btn primary" onClick={() => setWriting(true)}>Add a note</button> : undefined} />
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search notes…" filters={[{ key: 'unread', label: 'notes', options: [{ value: 'true', label: 'Unread only' }] }]} />
      {list.error ? <div className="alert r" role="alert">{list.error}</div> : null}
      {!list.loading && !list.rows.length ? <div className="card empty"><strong>No handover notes</strong></div> : null}
      <div className="stack">
        {list.rows.map((note) => (
          <article key={note.id} className="card">
            <div className="row between"><strong>{note.residentName ?? 'Whole home'}</strong><div className="row">{note.isImportant ? <span className="badge r">Important</span> : null}{!note.readByMe ? <span className="badge b">New</span> : null}</div></div>
            <p style={{ whiteSpace: 'pre-wrap' }}>{note.note}</p>
            {note.attendedResidents.length ? (
              <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap', marginBottom: '.5rem' }}>
                <span className="muted small-text">Cared for:</span>
                {note.attendedResidents.map((resident) => <Link key={resident.id} className="btn small" href={`/care/residents/journey/?id=${resident.id}`}>{resident.name}</Link>)}
              </div>
            ) : null}
            <div className="cell-sub"><PersonLabel userId={note.authorId} name={note.authorName} /> · {formatDateTime(note.createdAt)}{note.readBy.length ? ` · read by ${note.readBy.join(', ')}` : ''}</div>
            {!note.readByMe ? <button type="button" className="btn small" onClick={() => read(note.id)}>I have read this</button> : null}
          </article>
        ))}
      </div>
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {writing ? <HandoverPanel careHomeId={careHomeId} onClose={() => setWriting(false)} onSaved={list.reload} /> : null}
    </>
  );
}
