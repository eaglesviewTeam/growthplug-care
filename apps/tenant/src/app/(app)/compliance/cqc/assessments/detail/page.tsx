'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { CQC_DOMAINS, type CqcAssessmentDetail, type CqcAssessmentItemView, type CqcRating } from '@growthplug-care/shared-types';
import { CheckboxField, ModalDialog, PageHeader, StatusBadge, StatusFrom, TextAreaField, formatDate, toast } from '@growthplug-care/shared-ui';
import { RatingBadge } from '../../../../../../components/compliance/CqcPerformanceCard';
import { CQC_DOMAIN_LABELS, CQC_RATING_OPTIONS } from '../../../../../../constants/cqc';
import { ASSESSMENT_STATUS_TONES, DOMAIN_RESULT_LABELS, FRAMEWORK_KIND_LABELS } from '../../../../../../constants/cqc-ui';
import { services } from '../../../../../../lib/api';
import { messageOf } from '../../../../../../lib/validation';

function ItemCard({ item, editable, onChange }: { item: CqcAssessmentItemView; editable: boolean; onChange: (patch: { rating?: CqcRating | ''; insufficientEvidence?: boolean; comments?: string }) => Promise<void> }) {
  const [comments, setComments] = useState(item.comments ?? '');
  return (
    <div className="card">
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div><strong>{item.reference}</strong> <span>{item.title}</span><div className="cell-sub">{item.itemKind === 'STATEMENT' ? 'Quality statement' : 'KLOE'} · framework version {item.sourceVersion}</div></div>
        <span title="Verified, in-date evidence linked to this item" className="badge n">{item.evidenceCount} evidence</span>
      </div>
      {item.description ? <p className="muted small-text" style={{ marginBottom: 0 }}>{item.description}</p> : null}
      {item.questions.length ? <div style={{ marginTop: '.6rem' }}><div className="label small-text">Questions to answer</div><ul style={{ margin: '.2rem 0 0', paddingLeft: '1.2rem' }}>{item.questions.map((question) => <li key={question}>{question}</li>)}</ul></div> : null}
      {item.expectedOutcomes ? <p className="small-text" style={{ marginBottom: 0 }}><span className="muted">Expected outcome: </span>{item.expectedOutcomes}</p> : null}
      {item.regulations.length ? <p className="small-text" style={{ marginBottom: 0 }}><span className="muted">Regulations: </span>{item.regulations.map((regulation) => <Link key={regulation.id} href={`/compliance/cqc/regulations/detail/?id=${regulation.id}`} style={{ marginRight: '.6rem' }}>{regulation.reference}</Link>)}</p> : null}
      <div className="row" style={{ marginTop: '.8rem', gap: '.4rem' }} role="radiogroup" aria-label={`Rating for ${item.reference}`}>
        {CQC_RATING_OPTIONS.map((option) => (
          <button key={option.value} type="button" role="radio" aria-checked={item.rating === option.value} disabled={!editable} className={'btn small' + (item.rating === option.value ? ' primary' : '')} onClick={() => onChange({ rating: item.rating === option.value ? '' : (option.value as CqcRating) })}>{option.label}</button>
        ))}
        <CheckboxField label="Insufficient evidence" checked={item.insufficientEvidence} disabled={!editable} onChange={(checked) => onChange({ insufficientEvidence: checked })} />
      </div>
      <TextAreaField label="Comments" value={comments} onChange={setComments} rows={2} />
      {editable && comments !== (item.comments ?? '') ? <button type="button" className="btn small" onClick={() => onChange({ comments })}>Save comment</button> : null}
    </div>
  );
}

function Workspace() {
  const id = useSearchParams().get('id') ?? '';
  const [detail, setDetail] = useState<CqcAssessmentDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState<'approve' | 'return' | null>(null);
  const [comments, setComments] = useState('');

  const load = useCallback(() => services.cqc.assessment(id).then(setDetail).catch((error) => setProblem(messageOf(error))), [id]);
  useEffect(() => { if (id) void load(); else setProblem('No assessment was chosen.'); }, [id, load]);

  const byDomain = useMemo(() => CQC_DOMAINS.map((domain) => ({ domain, items: (detail?.items ?? []).filter((item) => item.domain === domain) })).filter((group) => group.items.length), [detail]);
  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/compliance/cqc/assessments/">Back to assessments</Link></p></div>;
  if (!detail) return <div className="skeleton" style={{ height: 240 }} />;

  const answered = detail.items.filter((item) => item.rating || item.insufficientEvidence).length;
  const editable = detail.can.respond;
  const run = async (action: () => Promise<CqcAssessmentDetail>, success?: string) => {
    setBusy(true);
    try { setDetail(await action()); if (success) toast(success); } catch (error) { toast(messageOf(error), 'error'); } finally { setBusy(false); }
  };
  const respond = (item: CqcAssessmentItemView) => (patch: { rating?: CqcRating | ''; insufficientEvidence?: boolean; comments?: string }) =>
    run(() => services.cqc.respond(detail.id, item.id, {
      rating: patch.insufficientEvidence ?? item.insufficientEvidence ? undefined : (patch.rating !== undefined ? patch.rating || undefined : item.rating ?? undefined),
      insufficientEvidence: patch.insufficientEvidence ?? item.insufficientEvidence,
      comments: patch.comments ?? item.comments ?? undefined,
    }));
  const decide = async () => {
    if (!decision) return;
    if (decision === 'return' && !comments.trim()) { toast('Explain what needs to change.', 'error'); return; }
    await run(() => (decision === 'approve' ? services.cqc.approveAssessment(detail.id, comments || undefined) : services.cqc.returnAssessment(detail.id, comments)), decision === 'approve' ? 'Assessment approved.' : 'Assessment sent back.');
    setDecision(null);
    setComments('');
  };
  const result = detail.result;

  return (
    <>
      <PageHeader
        title={detail.name}
        subtitle={`${detail.reference} · ${detail.careHomeName} · ${FRAMEWORK_KIND_LABELS[detail.frameworkKind]} · ${formatDate(detail.periodStart)} – ${formatDate(detail.periodEnd)} · lead ${detail.leadName}`}
        actions={
          <>
            <Link href="/compliance/cqc/assessments/" className="btn">Back</Link>
            {detail.can.submit ? <button type="button" className="btn primary" disabled={busy} onClick={() => run(() => services.cqc.submitAssessment(detail.id), 'Submitted for approval.')}>Submit for approval</button> : null}
            {detail.can.decide ? <><button type="button" className="btn primary" onClick={() => setDecision('approve')}>Approve</button><button type="button" className="btn danger" onClick={() => setDecision('return')}>Send back</button></> : null}
          </>
        }
      />
      <div className="stack">
        {detail.status === 'RETURNED' && detail.decisionComments ? <div className="alert a" role="status"><span><strong>Returned{detail.decidedByName ? ` by ${detail.decidedByName}` : ''}:</strong> {detail.decisionComments}</span></div> : null}
        {detail.status === 'PENDING_REVIEW' ? <div className="alert b" role="status"><span>Submitted by {detail.submittedByName ?? 'the lead'} on {formatDate(detail.submittedAt)} and waiting for someone else to approve it.</span></div> : null}
        <div className="card">
          <div className="row between">
            <div className="row"><StatusFrom map={ASSESSMENT_STATUS_TONES} value={detail.status} /><span className="muted small-text">Framework: {detail.frameworkVersion}</span></div>
            <span className="small-text">{answered} of {detail.items.length} answered</span>
          </div>
          <div className="bar" style={{ marginTop: '.6rem' }} aria-hidden="true"><i style={{ width: `${detail.items.length ? Math.round((answered / detail.items.length) * 100) : 0}%` }} /></div>
        </div>

        {result ? (
          <section className="card" aria-labelledby="result-title">
            <div className="row between"><h2 id="result-title" style={{ margin: 0, fontSize: '1.05rem' }}>{detail.status === 'APPROVED' ? 'Approved result' : 'Indicative result so far'}</h2><StatusBadge tone="n">Rules v{result.methodologyVersion}</StatusBadge></div>
            <div className="cqc-overall">
              <div className="cqc-overall-value">{result.overall.rating ? <RatingBadge rating={result.overall.rating} /> : <StatusBadge tone="n">{result.overall.status === 'INSUFFICIENT_EVIDENCE' ? 'Insufficient evidence' : 'Not rated yet'}</StatusBadge>}</div>
              <div className="muted small-text">{result.overall.explanation.join(' ') || 'Answer the items to see a result.'}</div>
              {result.requiresManualReview ? <div className="alert a" style={{ marginTop: '.6rem', marginBottom: 0 }}><span><strong>A person must look closely before this is approved.</strong> {result.reviewReasons.join(' ')}</span></div> : null}
            </div>
            <dl className="cqc-ratings">
              {result.domains.map((entry) => (
                <div key={entry.domain}>
                  <dt>{CQC_DOMAIN_LABELS[entry.domain]}</dt>
                  <dd>{entry.rating ? <RatingBadge rating={entry.rating} /> : <StatusBadge tone="n">{DOMAIN_RESULT_LABELS[entry.status]}</StatusBadge>}<div className="cell-sub">{entry.explanation[entry.explanation.length - 1]}</div></dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {byDomain.map((group) => (
          <section key={group.domain} aria-labelledby={`domain-${group.domain}`} className="stack">
            <h2 id={`domain-${group.domain}`} style={{ margin: '.6rem 0 0', fontSize: '1.15rem' }}>{CQC_DOMAIN_LABELS[group.domain]}</h2>
            {group.items.map((item) => <ItemCard key={`${item.id}-${item.rating}-${item.insufficientEvidence}`} item={item} editable={editable && !busy} onChange={respond(item)} />)}
          </section>
        ))}
      </div>

      <ModalDialog open={!!decision} title={decision === 'approve' ? 'Approve this assessment' : 'Send this assessment back'} onClose={() => !busy && setDecision(null)} footer={<><button type="button" className="btn" onClick={() => setDecision(null)} disabled={busy}>Cancel</button><button type="button" className={'btn ' + (decision === 'approve' ? 'primary' : 'danger')} onClick={decide} disabled={busy}>{decision === 'approve' ? 'Approve' : 'Send back'}</button></>}>
        <TextAreaField label={decision === 'return' ? 'What needs to change? *' : result?.requiresManualReview ? 'Your comment *' : 'Comment'} value={comments} onChange={setComments} rows={4} hint={decision === 'approve' && result?.requiresManualReview ? `A closer look is needed: ${result.reviewReasons.join(' ')}` : undefined} />
      </ModalDialog>
    </>
  );
}

export default function AssessmentDetailPage() {
  return <Suspense fallback={null}><Workspace /></Suspense>;
}
