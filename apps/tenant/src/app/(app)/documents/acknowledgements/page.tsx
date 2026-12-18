'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MyAcknowledgementView, OpenedAcknowledgement } from '@growthplug-care/shared-types';
import { PageHeader, Paginator, StatusFrom, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { PolicyBadge } from '../../../../components/documents/PolicyBadge';
import { PolicyQuizPanel } from '../../../../components/documents/PolicyQuizPanel';
import { ACKNOWLEDGEMENT_STATUS_OPTIONS, ACKNOWLEDGEMENT_TONES } from '../../../../constants/documents';
import { services } from '../../../../lib/api';
import { saveDocumentFile } from '../../../../lib/document-download';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

/** Staff open each policy, then confirm they have read and understood it. */
export default function MyAcknowledgementsPage() {
  const canBrowse = usePermission('document:view');
  const [filters, setFilters] = useState<Record<string, string>>({ status: 'PENDING' });
  const [reading, setReading] = useState<{ item: MyAcknowledgementView; opened: OpenedAcknowledgement } | null>(null);
  const [busy, setBusy] = useState('');
  const [readToEnd, setReadToEnd] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const textBox = useRef<HTMLDivElement | null>(null);
  const list = usePaginatedList<MyAcknowledgementView>((query) => services.documents.mine.list(query), filters);

  async function open(item: MyAcknowledgementView) {
    setBusy(item.id);
    try {
      const opened = await services.documents.mine.open(item.id);
      if (opened.hasFile) saveDocumentFile(await services.documents.mine.file(item.id), opened.fileName ?? `${item.reference}-${item.versionLabel}`);
      setReadToEnd(opened.readToEnd);
      setQuizOpen(false);
      setReading({ item, opened });
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy('');
    }
  }

  /** The quiz opens only once the person has scrolled to the end of the policy text. */
  const checkReachedEnd = useCallback(() => {
    const box = textBox.current;
    if (!box || readToEnd || !reading) return;
    if (box.scrollTop + box.clientHeight < box.scrollHeight - 8) return;
    setReadToEnd(true);
    services.documents.mine.finishedReading(reading.item.id).catch((error) => { setReadToEnd(false); toast(messageOf(error), 'error'); });
  }, [readToEnd, reading]);
  // A short policy fits without scrolling, so reaching the end is immediate.
  useEffect(() => { checkReachedEnd(); }, [checkReachedEnd, reading?.opened.text]);

  async function confirm(item: MyAcknowledgementView) {
    setBusy(item.id);
    try {
      await services.documents.mine.acknowledge(item.id);
      toast('Thank you. That is recorded.');
      setReading(null);
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy('');
    }
  }

  return (
    <>
      <PageHeader
        title="Policies for me to read"
        subtitle="Open each one, read it, then tell us you have understood it."
        actions={canBrowse ? <Link href="/documents/" className="btn">All documents</Link> : undefined}
      />
      <div className="row" role="group" aria-label="Show" style={{ gap: '.5rem', marginBottom: '1rem' }}>
        {ACKNOWLEDGEMENT_STATUS_OPTIONS.map((option) => (
          <button key={option.value} type="button" className={`btn ${filters['status'] === option.value ? 'primary' : ''}`} aria-pressed={filters['status'] === option.value} onClick={() => setFilters({ status: option.value })}>{option.value === 'PENDING' ? 'Still to read' : 'Done'}</button>
        ))}
      </div>
      {list.error ? <div className="alert r" role="alert">{list.error}</div> : null}
      {!list.loading && !list.rows.length ? <div className="card empty"><strong>{filters['status'] === 'PENDING' ? 'Nothing to read right now.' : 'Nothing here yet.'}</strong></div> : null}
      <div className="stack">
        {list.rows.map((item) => (
          <div key={item.id} className="card">
            <div className="row between" style={{ flexWrap: 'wrap', gap: '.75rem' }}>
              <div>
                <h3 style={{ margin: 0 }}>{item.title}</h3>
                <div className="cell-sub">{item.reference} · version {item.versionLabel}</div>
                <div style={{ marginTop: '.5rem' }}>
                  <StatusFrom map={ACKNOWLEDGEMENT_TONES} value={item.status} />
                  {item.status === 'PENDING' ? <span className={`badge ${item.isOverdue ? 'r' : 'n'}`} style={{ marginLeft: '.5rem' }}>{item.isOverdue ? 'Overdue: ' : 'Please finish by '}{formatDate(item.dueDate)}</span> : <span className="muted small-text" style={{ marginLeft: '.5rem' }}>{item.acknowledgedAt ? `Done ${formatDate(item.acknowledgedAt)}` : ''}</span>}
                  {item.quizPassedAt ? <span className="row" style={{ marginLeft: '.5rem', display: 'inline-flex', gap: '.3rem', alignItems: 'center', verticalAlign: 'middle' }}><PolicyBadge percent={item.quizBestPercent ?? 0} size={28} title={item.title} /><span className="badge g">Policy understood · {item.quizBestPercent}%</span></span> : null}
                </div>
              </div>
              <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn" style={{ minHeight: 48 }} disabled={busy === item.id} onClick={() => open(item)}>{busy === item.id ? 'Opening…' : item.status === 'PENDING' ? 'Open and read' : 'Read again'}</button>
                {item.status === 'PENDING' && item.openedAt ? <button type="button" className="btn primary" style={{ minHeight: 48 }} disabled={busy === item.id || (item.readingRequired && !item.readToEnd)} title={item.readingRequired && !item.readToEnd ? 'Open the policy and read to the end first' : undefined} onClick={() => confirm(item)}>I have read and understood</button> : null}
              </div>
            </div>
          </div>
        ))}
      </div>
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {reading ? (
        <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setReading(null)}>
          <div className="dialog" role="dialog" aria-modal="true" aria-label={reading.item.title} style={{ width: 'min(720px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2>{reading.item.title}</h2>
            {quizOpen ? (
              <PolicyQuizPanel acknowledgementId={reading.item.id} onClose={() => setQuizOpen(false)} onBadgeEarned={list.reload} />
            ) : (
              <>
                {reading.opened.hasFile ? <p className="muted">The file has been downloaded. Read it, then come back and confirm.</p> : null}
                {reading.opened.text ? <div ref={textBox} onScroll={checkReachedEnd} style={{ whiteSpace: 'pre-wrap', maxHeight: '50vh', overflowY: 'auto' }} tabIndex={0}>{reading.opened.text}</div> : !reading.opened.hasFile ? <p className="muted">There is nothing to display for this version.</p> : null}
                {reading.opened.text ? <p className="muted small-text" role="status">{readToEnd ? 'You have reached the end. You can take the quiz now.' : 'Scroll to the end of the policy to unlock the quiz.'}</p> : null}
                <div className="row" style={{ justifyContent: 'flex-end', marginTop: '1rem', gap: '.5rem', flexWrap: 'wrap' }}>
                  <button type="button" className="btn" onClick={() => setReading(null)}>Close</button>
                  {reading.opened.text ? <button type="button" className="btn" style={{ minHeight: 48 }} disabled={!readToEnd} onClick={() => setQuizOpen(true)}>{reading.item.quizPassedAt ? 'Take the quiz again' : 'Take the quiz'}</button> : null}
                  {reading.item.status === 'PENDING' ? <button type="button" className="btn primary" style={{ minHeight: 48 }} disabled={busy === reading.item.id || (reading.opened.readingRequired && !readToEnd)} title={reading.opened.readingRequired && !readToEnd ? 'Scroll to the end of the policy first' : undefined} onClick={() => confirm(reading.item)}>I have read and understood</button> : null}
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
