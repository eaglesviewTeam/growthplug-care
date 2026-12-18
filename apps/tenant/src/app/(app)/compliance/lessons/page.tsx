'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { LessonLearnedView } from '@growthplug-care/shared-types';
import { ConfirmDialog, DataTable, ListToolbar, ModalDialog, PageHeader, Paginator, StatusFrom, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { LessonThemesPanel } from '../../../../components/compliance/LessonThemesPanel';
import { LessonPanel } from '../../../../components/compliance/LessonPanel';
import { LESSON_PAGE_COPY, LESSON_SCOPE_LABELS, LESSON_SOURCE_LABELS, LESSON_SOURCE_OPTIONS, LESSON_STATUS_OPTIONS, LESSON_STATUS_TONES } from '../../../../constants/lessons';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useAuthStore } from '../../../../store/auth.store';
import { useCareHomeStore } from '../../../../store/care-home.store';

function LessonsLearned() {
  const lessonId = useSearchParams().get('lessonId');
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const me = useAuthStore((state) => state.profile);
  const canCreate = usePermission('correctiveAction:create');
  const canManage = usePermission('correctiveAction:edit');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', sourceGroup: '', lessonStatus: '' });
  const list = usePaginatedList<LessonLearnedView>((query) => services.lessons.list(query), { ...filters, careHomeId });
  const [editing, setEditing] = useState<LessonLearnedView | 'new' | null>(null);
  const [viewing, setViewing] = useState<LessonLearnedView | null>(null);
  const [removing, setRemoving] = useState<LessonLearnedView | null>(null);
  const [busy, setBusy] = useState(false);
  // A link from elsewhere names one lesson: open it once.
  useEffect(() => {
    if (!lessonId) return;
    services.lessons.get(lessonId).then(setViewing).catch((error) => toast(messageOf(error), 'error'));
  }, [lessonId]);
  const canChange = (lesson: LessonLearnedView) => lesson.ownerId === me?.id || canManage;

  async function share(lesson: LessonLearnedView) {
    try { const shared = await services.lessons.share(lesson.id); toast(`Shared with ${LESSON_SCOPE_LABELS[shared.shareScope].toLowerCase()}.`); if (viewing?.id === lesson.id) setViewing(shared); list.reload(); } catch (error) { toast(messageOf(error), 'error'); }
  }

  async function remove() {
    if (!removing) return;
    setBusy(true);
    try { await services.lessons.remove(removing.id); toast('Lesson removed.'); setRemoving(null); setViewing(null); list.reload(); } catch (error) { toast(messageOf(error), 'error'); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title={LESSON_PAGE_COPY.title} subtitle={LESSON_PAGE_COPY.subtitle} actions={canCreate ? <button type="button" className="btn primary" onClick={() => setEditing('new')}>＋ Lesson learned</button> : null} />
      <LessonThemesPanel onOpenLesson={(reference) => setFilters((current) => ({ ...current, search: reference }))} />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search lessons…" filters={[
          { key: 'sourceGroup', label: 'sources', options: LESSON_SOURCE_OPTIONS },
          { key: 'lessonStatus', label: 'statuses', options: LESSON_STATUS_OPTIONS },
        ]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={setViewing}
          emptyTitle={LESSON_PAGE_COPY.emptyTitle}
          emptyHint={canCreate ? LESSON_PAGE_COPY.emptyHint : undefined}
          columns={[
            { key: 'title', header: 'Lesson', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.careHomeName ?? 'Every home'}</div></> },
            { key: 'source', header: 'From', render: (row) => <>{LESSON_SOURCE_LABELS[row.sourceGroup]}{row.sourceReference ? <div className="cell-sub">{row.sourceReference}</div> : null}</> },
            { key: 'owner', header: 'Written by', render: (row) => <>{row.ownerName}<div className="cell-sub">{formatDate(row.createdAt)}</div></> },
            { key: 'status', header: 'Status', render: (row) => <><StatusFrom map={LESSON_STATUS_TONES} value={row.status} />{row.status === 'SHARED' ? <div className="cell-sub">{LESSON_SCOPE_LABELS[row.shareScope]}</div> : null}</> },
            {
              key: 'actions', header: '',
              render: (row) => canChange(row) ? (
                <div className="row" onClick={(event) => event.stopPropagation()} style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  {row.status === 'DRAFT' ? <button type="button" className="btn small primary" onClick={() => share(row)}>Share</button> : null}
                  <button type="button" className="btn small" onClick={() => setEditing(row)}>Edit</button>
                </div>
              ) : null,
            },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>

      <ModalDialog
        wide
        open={!!viewing}
        title={viewing?.title ?? ''}
        onClose={() => setViewing(null)}
        footer={viewing ? (
          <>
            {canChange(viewing) ? <button type="button" className="btn danger" onClick={() => setRemoving(viewing)}>Remove</button> : null}
            {canChange(viewing) ? <button type="button" className="btn" onClick={() => { setEditing(viewing); setViewing(null); }}>Edit</button> : null}
            {canChange(viewing) && viewing.status === 'DRAFT' ? <button type="button" className="btn primary" onClick={() => share(viewing)}>Share</button> : null}
            <button type="button" className="btn" onClick={() => setViewing(null)}>Close</button>
          </>
        ) : null}
      >
        {viewing ? (
          <>
            <p className="cell-sub" style={{ marginTop: 0 }}><StatusFrom map={LESSON_STATUS_TONES} value={viewing.status} /> {viewing.reference} · {viewing.careHomeName ?? 'Every home'} · {LESSON_SOURCE_LABELS[viewing.sourceGroup]} · written by {viewing.ownerName} on {formatDate(viewing.createdAt)}</p>
            {viewing.correctiveActionId ? <p><Link href={`/actions/detail/?id=${viewing.correctiveActionId}`}>From action {viewing.sourceReference}{viewing.sourceTitle ? `: ${viewing.sourceTitle}` : ''}</Link></p> : null}
            <h3>What happened</h3><p style={{ whiteSpace: 'pre-wrap' }}>{viewing.whatHappened}</p>
            <h3>What we learned</h3><p style={{ whiteSpace: 'pre-wrap' }}>{viewing.whatWeLearned}</p>
            {viewing.whatWeWillChange ? <><h3>What we will change</h3><p style={{ whiteSpace: 'pre-wrap' }}>{viewing.whatWeWillChange}</p></> : null}
          </>
        ) : null}
      </ModalDialog>

      {editing ? <LessonPanel lesson={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => list.reload()} /> : null}
      <ConfirmDialog open={!!removing} title="Remove this lesson?" message="It is removed for everyone it was shared with." confirmLabel="Remove" danger busy={busy} onConfirm={remove} onCancel={() => setRemoving(null)} />
    </>
  );
}

export default function LessonsLearnedPage() {
  return <Suspense fallback={null}><LessonsLearned /></Suspense>;
}
