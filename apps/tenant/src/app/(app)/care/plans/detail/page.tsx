'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { CARE_REVIEW_OUTCOME_LABELS, type ActivityView, type CarePlanDetail } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { CareBanner } from '../../../../../components/care/CareBanner';
import { ChangeRequestsCard } from '../../../../../components/care/ChangeRequestsCard';
import { PlanActivitiesCard } from '../../../../../components/care/daily/PlanActivitiesCard';
import { CarePlanDialog } from '../../../../../components/care/CarePlanDialog';
import { CarePlanPanel } from '../../../../../components/care/CarePlanPanel';
import { CARE_PLAN_STATUS_TONES, REVIEW_STATE_TONES } from '../../../../../constants/care';
import type { CarePlanDialogMode } from '../../../../../interfaces/care.interface';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';

const SECTIONS: Array<{ key: 'summary' | 'goals' | 'interventions' | 'risks' | 'preferences'; title: string }> = [
  { key: 'summary', title: 'Summary' },
  { key: 'goals', title: 'Goals' },
  { key: 'interventions', title: 'What staff will do' },
  { key: 'risks', title: 'Risks to watch for' },
  { key: 'preferences', title: 'Their preferences' },
];

function DetailView() {
  const router = useRouter();
  const id = useSearchParams().get('id') ?? '';
  const [plan, setPlan] = useState<CarePlanDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [dialog, setDialog] = useState<CarePlanDialogMode | null>(null);
  const [editing, setEditing] = useState(false);
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    services.care.plans.get(id).then(setPlan).catch((error) => setProblem(messageOf(error)));
    services.care.plans.activity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function run(action: () => Promise<CarePlanDetail>, done: string, openNew = false) {
    setBusy(true);
    try {
      const result = await action();
      toast(done);
      if (openNew) router.push(`/care/plans/detail/?id=${result.id}`);
      else setPlan(result);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.care.plans.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/care/plans/">Back to care plans</Link></p></div>;
  if (!plan) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = plan;
  const inUse = plan.status === 'ACTIVE' || plan.status === 'UNDER_REVIEW';
  const latestReview = plan.reviews[0];

  return (
    <>
      <PageHeader
        title={`${plan.reference} · ${plan.title}`}
        subtitle={`${plan.domain} · version ${plan.versionNumber} · ${plan.resident.careHomeName}`}
        actions={
          <>
            <Link href="/care/plans/" className="btn">Back</Link>
            {permissions.canEdit ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit the draft</button> : null}
            {permissions.canSubmit ? <button type="button" className="btn" disabled={busy} onClick={() => run(() => services.care.plans.submit(plan.id), 'Sent for approval.')}>Send for approval</button> : null}
            {permissions.canReview ? <button type="button" className="btn" onClick={() => setDialog('review')}>Record a review</button> : null}
            {permissions.canNewVersion ? <button type="button" className="btn" disabled={busy} onClick={() => run(() => services.care.plans.newVersion(plan.id), 'New version started as a draft.', true)}>Write a new version</button> : null}
            {permissions.canArchive ? <button type="button" className="btn danger" onClick={() => setDialog('archive')}>Archive</button> : null}
            {permissions.canApprove ? <button type="button" className="btn primary" onClick={() => setDialog('approve')}>Approve</button> : null}
          </>
        }
      />
      <CareBanner />
      {plan.status === 'DRAFT' ? <div className="alert b" role="status"><span>This is a draft and is not in use until it is approved.</span></div> : null}
      {plan.status === 'UNDER_REVIEW' ? <div className="alert a" role="status"><span>The review of this plan is due. Record a review to confirm it still fits.</span></div> : null}
      {latestReview?.outcome === 'UPDATED' && permissions.canNewVersion ? <div className="alert a" role="status"><span>The last review found the plan needs updating. Use <strong>Write a new version</strong> to make the changes.</span></div> : null}

      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">Status</div><StatusFrom map={CARE_PLAN_STATUS_TONES} value={plan.status} /></div>
              <div><div className="muted small-text">Resident</div><Link href={`/care/residents/detail/?id=${plan.residentId}`}><strong>{plan.resident.name}</strong></Link><div className="cell-sub">{plan.resident.reference}</div></div>
              <div><div className="muted small-text">Next review</div>{inUse && plan.reviewDate ? <><StatusFrom map={REVIEW_STATE_TONES} value={plan.reviewState} /><div className="cell-sub">{formatDate(plan.reviewDate)}</div></> : <strong>Not set</strong>}</div>
              <div><div className="muted small-text">Written by</div><strong>{plan.authorName}</strong></div>
              <div><div className="muted small-text">Approved by</div><strong>{plan.approvedByName ? `${plan.approvedByName}, ${formatDate(plan.approvedAt)}` : 'Not yet'}</strong></div>
            </div>
          </div>
          {SECTIONS.map((section) => (plan[section.key] ? <div key={section.key} className="card"><h3>{section.title}</h3><p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{plan[section.key]}</p></div> : null))}
          <PlanActivitiesCard planId={plan.id} editable={permissions.canEdit} />
          <ChangeRequestsCard planId={plan.id} careHomeId={plan.resident.careHomeId} inUse={inUse} />
          <div className="card">
            <h3>Reviews</h3>
            {!plan.reviews.length ? <p className="muted" style={{ margin: 0 }}>No review has been recorded yet.</p> : (
              <ul className="timeline">
                {plan.reviews.map((review) => (
                  <li key={review.id}>
                    <time>{formatDateTime(review.reviewedAt)}</time>
                    <div>
                      <strong>{CARE_REVIEW_OUTCOME_LABELS[review.outcome]}</strong> · {review.reviewerName}
                      {review.notes ? <div style={{ whiteSpace: 'pre-wrap' }}>{review.notes}</div> : null}
                      <div className="cell-sub">{review.residentInvolved ? 'Resident took part' : 'Resident did not take part'} · {review.familyInvolved ? 'Family took part' : 'Family did not take part'}{review.nextReviewAt ? ` · next review ${formatDate(review.nextReviewAt)}` : ''}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <h3>Versions</h3>
            <ul className="timeline">
              {plan.versions.map((version) => (
                <li key={version.id}>
                  <div style={{ flex: 1 }}>
                    {version.id === plan.id ? <strong>Version {version.versionNumber} (this one)</strong> : <Link href={`/care/plans/detail/?id=${version.id}`}>Version {version.versionNumber}</Link>}
                    <div className="cell-sub">{version.reference}{version.approvedAt ? ` · approved ${formatDate(version.approvedAt)}` : ''}</div>
                  </div>
                  <StatusFrom map={CARE_PLAN_STATUS_TONES} value={version.status} />
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h3>Conversation</h3>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button>
            <ul className="timeline">
              {comments.map((entry) => <li key={entry.id}><time>{formatDateTime(entry.createdAt)}</time><div><strong>{entry.authorName}</strong><div>{entry.body}</div></div></li>)}
            </ul>
          </div>
        </div>
      </div>
      {editing ? <CarePlanPanel plan={plan} onClose={() => setEditing(false)} onSaved={setPlan} /> : null}
      {dialog ? <CarePlanDialog plan={plan} mode={dialog} onClose={() => setDialog(null)} onDone={load} /> : null}
    </>
  );
}

export default function CarePlanDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
