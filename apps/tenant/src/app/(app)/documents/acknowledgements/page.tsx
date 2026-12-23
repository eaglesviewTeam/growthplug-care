'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MyAcknowledgementView, OpenedAcknowledgement } from '@growthplug-care/shared-types';
import { PageHeader, Paginator, StatusFrom, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { PolicyBadge } from '../../../../components/documents/PolicyBadge';
import { PolicyTextView } from '../../../../components/documents/PolicyTextView';
import { PolicyQuizPanel } from '../../../../components/documents/PolicyQuizPanel';
import { ACKNOWLEDGEMENT_STATUS_OPTIONS, ACKNOWLEDGEMENT_TONES } from '../../../../constants/documents';
import { services } from '../../../../lib/api';
import { isPdfFile, saveDocumentFile } from '../../../../lib/document-download';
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
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  /** The text is the reading copy; the original file can be looked at beside it. */
  const [showOriginal, setShowOriginal] = useState(false);
  const textBox = useRef<HTMLDivElement | null>(null);
  const list = usePaginatedList<MyAcknowledgementView>((query) => services.documents.mine.list(query), filters);

  async function open(item: MyAcknowledgementView) {
    setBusy(item.id);
    try {
      const opened = await services.documents.mine.open(item.id);
      setReadToEnd(opened.readToEnd);
      setQuizOpen(false);
      setFileUrl(null);
      setShowOriginal(false);
      setReading({ item, opened });
      // A PDF with no text of its own is shown in place, so it is read here and not downloaded behind the person's back.
      if (opened.hasFile && !opened.text && isPdfFile(opened.fileName)) setFileUrl(URL.createObjectURL(await services.documents.mine.file(item.id)));
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy('');
    }
  }

  /** Looks at the original PDF instead of the reading copy. Reaching the end is counted on the reading copy only. */
  async function toggleOriginal(item: MyAcknowledgementView) {
    if (showOriginal) { setShowOriginal(false); return; }
    try {
      if (!fileUrl) setFileUrl(URL.createObjectURL(await services.documents.mine.file(item.id)));
      setShowOriginal(true);
    } catch (error) { toast(messageOf(error), 'error'); }
  }

  function closeReading() {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    setFileUrl(null);
    setReading(null);
  }

  async function downloadOriginal(item: MyAcknowledgementView, opened: OpenedAcknowledgement) {
    try { saveDocumentFile(await services.documents.mine.file(item.id), opened.fileName ?? `${item.reference}-${item.versionLabel}`); } catch (error) { toast(messageOf(error), 'error'); }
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
      closeReading();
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
        subtitle="Open each one, read it to the end, pass the short quiz, then confirm you have understood it."
        actions={<><Link href="/documents/quiz-history/" className="btn">My quiz history</Link>{canBrowse ? <Link href="/documents/" className="btn">All documents</Link> : null}</>}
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
              </div>
            </div>
          </div>
        ))}
      </div>
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {reading ? (
        <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && closeReading()}>
          <div className="dialog" role="dialog" aria-modal="true" aria-label={reading.item.title} style={{ width: 'min(720px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2>{reading.item.title}</h2>
            {quizOpen ? (
              <PolicyQuizPanel acknowledgementId={reading.item.id} onClose={() => setQuizOpen(false)} onBadgeEarned={() => { setReading((current) => (current ? { ...current, item: { ...current.item, quizPassedAt: new Date().toISOString() } } : current)); list.reload(); }} />
            ) : (
              <>
                {reading.opened.text && showOriginal && fileUrl ? (
                  <iframe src={fileUrl} title={`${reading.item.title} (original)`} style={{ width: '100%', height: '55vh', border: '1px solid var(--border)', borderRadius: 12 }} />
                ) : reading.opened.text ? (
                  <div ref={textBox} onScroll={checkReachedEnd} style={{ maxHeight: '55vh', overflowY: 'auto', paddingRight: '.5rem' }} tabIndex={0}><PolicyTextView text={reading.opened.text} /></div>
                ) : fileUrl ? (
                  <iframe src={fileUrl} title={reading.item.title} style={{ width: '100%', height: '55vh', border: '1px solid var(--border)', borderRadius: 12 }} />
                ) : reading.opened.hasFile ? (
                  <p className="muted">This file cannot be shown here. Download it to read it, then come back.</p>
                ) : <p className="muted">There is nothing to display for this version.</p>}
                {reading.opened.text ? <p className="muted small-text" role="status">{readToEnd ? (reading.opened.quizRequired && !reading.item.quizPassedAt ? 'You have reached the end. Take the quiz and score 90% or more to confirm. You can try as many times as you need.' : 'You have reached the end. You can confirm now.') : 'Scroll to the end of the policy to continue. The quiz appears when you do, and the confirmation once you have passed it.'}</p> : null}
                <div className="row" style={{ justifyContent: 'flex-end', marginTop: '1rem', gap: '.5rem', flexWrap: 'wrap' }}>
                  <button type="button" className="btn" onClick={closeReading}>Close</button>
                  {reading.opened.text && reading.opened.hasFile && isPdfFile(reading.opened.fileName) ? <button type="button" className="btn" onClick={() => void toggleOriginal(reading.item)}>{showOriginal ? 'Back to the reading copy' : 'See the original'}</button> : null}
                  {reading.opened.hasFile ? <button type="button" className="btn" onClick={() => void downloadOriginal(reading.item, reading.opened)}>Download the original</button> : null}
                  {reading.opened.text && readToEnd ? <button type="button" className="btn" style={{ minHeight: 48 }} onClick={() => setQuizOpen(true)}>{reading.item.quizPassedAt ? 'Take the quiz again' : 'Take the quiz'}</button> : null}
                  {reading.item.status === 'PENDING' && (readToEnd || (!reading.opened.text && !reading.opened.hasFile)) && (!reading.opened.quizRequired || reading.item.quizPassedAt) ? <button type="button" className="btn primary" style={{ minHeight: 48 }} disabled={busy === reading.item.id} onClick={() => confirm(reading.item)}>I have read and understood</button> : null}
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
