'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { CONTINUITY_PLAN_TYPE_LABELS, type ActivityView, type ContinuityPlanDetail } from '@growthplug-care/shared-types';
import { ConfirmDialog, PageHeader, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { ContactsEditor, contactPayload, validateContacts } from '../../../../components/continuity/ContactsEditor';
import { ExercisePlanPanel } from '../../../../components/continuity/ExercisePlanPanel';
import { PlanEvidence } from '../../../../components/continuity/PlanEvidence';
import { PlanFormPanel } from '../../../../components/continuity/PlanFormPanel';
import { DUE_STATE_TONES, PLAN_STATUS_TONES } from '../../../../constants/continuity';
import { contactRowsFrom, type ContactFormRow } from '../../../../interfaces/continuity.interface';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

type Dialog = 'approve' | 'archive' | 'version' | null;

function DetailView() {
  const router = useRouter();
  const id = useSearchParams().get('id') ?? '';
  const [plan, setPlan] = useState<ContinuityPlanDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(false);
  const [exercising, setExercising] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [contacts, setContacts] = useState<ContactFormRow[] | null>(null);
  const [contactErrors, setContactErrors] = useState<Record<string, string>>({});
  const canAddEvidence = usePermission('evidence:create', plan?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.continuity.plan(id).then(setPlan).catch((error) => setProblem(messageOf(error)));
    services.continuity.planActivity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function run(action: () => Promise<ContinuityPlanDetail>, done: string, then?: (updated: ContinuityPlanDetail) => void) {
    setBusy(true);
    try {
      const updated = await action();
      toast(done);
      setDialog(null);
      setNote('');
      if (then) then(updated);
      else setPlan(updated);
      services.continuity.planActivity(id).then(setComments).catch(() => undefined);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function saveContacts() {
    if (!contacts) return;
    const found = validateContacts(contacts);
    setContactErrors(found);
    if (Object.keys(found).length) return;
    await run(() => services.continuity.saveContacts(id, contactPayload(contacts)), 'Contacts saved.', (updated) => {
      setPlan(updated);
      setContacts(null);
    });
  }

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.continuity.commentOnPlan(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/continuity/">Back to continuity</Link></p></div>;
  if (!plan) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = plan;
  const otherDraft = plan.versions.find((version) => version.status === 'DRAFT' && version.id !== plan.id);
  const live = plan.versions.find((version) => version.status === 'ACTIVE' && version.id !== plan.id);

  return (
    <>
      <PageHeader
        title={`${plan.title}`}
        subtitle={`${plan.reference} · version ${plan.versionNumber} · ${plan.careHomeName ?? 'Every home'} · ${CONTINUITY_PLAN_TYPE_LABELS[plan.type]}`}
        actions={
          <>
            <Link href="/continuity/" className="btn">Back</Link>
            {permissions.canEdit ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit draft</button> : null}
            {permissions.canExercise ? <button type="button" className="btn" onClick={() => setExercising(true)}>Record a test</button> : null}
            {permissions.canCreateVersion ? <button type="button" className="btn" onClick={() => setDialog('version')}>Start a new version</button> : null}
            {permissions.canArchive ? <button type="button" className="btn danger" onClick={() => setDialog('archive')}>Archive</button> : null}
            {permissions.canApprove ? <button type="button" className="btn primary" onClick={() => setDialog('approve')}>Approve and make live</button> : null}
          </>
        }
      />
      {plan.status === 'DRAFT' ? (
        <div className="alert a" role="status">
          <span><strong>This is a draft and is not in use.</strong> {live ? <>The live version is <Link href={`/continuity/detail/?id=${live.id}`}>version {live.versionNumber}</Link>, which stays in use until this one is approved.</> : 'It goes live when someone other than its owner or author approves it.'}</span>
        </div>
      ) : null}
      {permissions.approveBlockedReason ? <div className="alert b" role="status"><span>{permissions.approveBlockedReason}</span></div> : null}
      {plan.status === 'ACTIVE' && otherDraft ? <div className="alert b" role="status"><span>A newer draft is waiting for approval: <Link href={`/continuity/detail/?id=${otherDraft.id}`}>version {otherDraft.versionNumber}</Link>.</span></div> : null}

      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">State</div><StatusFrom map={PLAN_STATUS_TONES} value={plan.status} /></div>
              <div><div className="muted small-text">Looked after by</div><strong>{plan.ownerName}</strong></div>
              <div><div className="muted small-text">Last tested</div><strong>{plan.lastTestedAt ? formatDate(plan.lastTestedAt) : 'Never'}</strong>{plan.status === 'ACTIVE' ? <div><StatusFrom map={DUE_STATE_TONES} value={plan.testState} /></div> : null}</div>
              <div><div className="muted small-text">Test again by</div><strong>{formatDate(plan.nextTestDue)}</strong></div>
              <div><div className="muted small-text">Review by</div><strong>{formatDate(plan.reviewDate)}</strong>{plan.status === 'ACTIVE' ? <div><StatusFrom map={DUE_STATE_TONES} value={plan.reviewState} /></div> : null}</div>
            </div>
          </div>
          {plan.scenario ? <div className="card"><h3>When it applies</h3><p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{plan.scenario}</p></div> : null}
          <div className="card">
            <h3>What to do</h3>
            {plan.content ? <p style={{ whiteSpace: 'pre-wrap', margin: 0, fontSize: '1.05rem', lineHeight: 1.55 }}>{plan.content}</p> : <p className="muted" style={{ margin: 0 }}>No steps written yet.</p>}
          </div>
          <div className="card">
            <div className="row between">
              <h3 style={{ margin: 0 }}>Who to ring</h3>
              {permissions.canEditContacts && !contacts ? <button type="button" className="btn small" onClick={() => setContacts(contactRowsFrom(plan.contacts))}>Change contacts</button> : null}
            </div>
            {contacts ? (
              <>
                <p className="muted small-text">Phone numbers can be corrected at any time without a new version of the plan.</p>
                <ContactsEditor rows={contacts} onChange={setContacts} errors={contactErrors} />
                <div className="row" style={{ marginTop: '1rem' }}>
                  <button type="button" className="btn primary" onClick={saveContacts} disabled={busy}>{busy ? 'Saving…' : 'Save contacts'}</button>
                  <button type="button" className="btn" onClick={() => { setContacts(null); setContactErrors({}); }}>Cancel</button>
                </div>
              </>
            ) : plan.contacts.length ? (
              <ol style={{ margin: '.8rem 0 0', paddingLeft: '1.2rem' }}>
                {plan.contacts.map((contact) => (
                  <li key={contact.id} style={{ marginBottom: '.5rem' }}>
                    <strong>{contact.name}</strong>{contact.role ? ` · ${contact.role}` : ''}<br />
                    <a href={`tel:${contact.phone.replace(/\s+/g, '')}`}>{contact.phone}</a>{contact.email ? <> · <a href={`mailto:${contact.email}`}>{contact.email}</a></> : null}
                  </li>
                ))}
              </ol>
            ) : <p className="muted" style={{ margin: '.8rem 0 0' }}>No contacts yet.</p>}
          </div>
          <PlanEvidence planId={plan.id} canAdd={canAddEvidence && plan.status !== 'ARCHIVED'} />
        </div>

        <div className="stack">
          <div className="card">
            <h3>Versions</h3>
            <ul className="timeline">
              {[...plan.versions].reverse().map((version) => (
                <li key={version.id}>
                  <time>{formatDate(version.updatedAt)}</time>
                  <div>
                    {version.id === plan.id ? <strong>Version {version.versionNumber} (this page)</strong> : <Link href={`/continuity/detail/?id=${version.id}`}>Version {version.versionNumber}</Link>}
                    <div><StatusFrom map={PLAN_STATUS_TONES} value={version.status} /></div>
                  </div>
                </li>
              ))}
            </ul>
            {plan.createdByName ? <p className="muted small-text" style={{ marginBottom: 0 }}>Drafted by {plan.createdByName}</p> : null}
          </div>
          <div className="card">
            <h3>Notes and history</h3>
            {!comments.length ? <p className="muted" style={{ margin: 0 }}>Nothing yet.</p> : null}
            <ul className="timeline">
              {comments.map((entry) => (
                <li key={`${entry.createdAt}-${entry.body}`}>
                  <time>{formatDateTime(entry.createdAt)}</time>
                  <div><strong>{entry.authorName}</strong><div style={{ whiteSpace: 'pre-wrap' }}>{entry.body}</div></div>
                </li>
              ))}
            </ul>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Add note</button>
          </div>
        </div>
      </div>

      {editing ? <PlanFormPanel plan={plan} onClose={() => setEditing(false)} onSaved={setPlan} /> : null}
      {exercising ? <ExercisePlanPanel plan={plan} onClose={() => setExercising(false)} onDone={setPlan} /> : null}
      <ConfirmDialog
        open={dialog === 'approve'}
        title="Approve this plan?"
        message={live ? `It will replace version ${live.versionNumber}, which is archived.` : 'It will go live straight away and appear in the emergency view.'}
        confirmLabel="Approve and make live"
        busy={busy}
        onConfirm={() => run(() => services.continuity.approvePlan(id), 'Plan approved and live.')}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'archive'}
        title="Archive this plan?"
        message="It will no longer appear in the emergency view. The history is kept."
        confirmLabel="Archive"
        danger
        busy={busy}
        onConfirm={() => run(() => services.continuity.archivePlan(id), 'Plan archived.')}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'version'}
        title="Start a new version?"
        message="This makes a draft copy you can change. The current version stays live until the new one is approved."
        confirmLabel="Start a new version"
        busy={busy}
        onConfirm={() => run(() => services.continuity.newPlanVersion(id), 'New draft started.', (created) => router.push(`/continuity/detail/?id=${created.id}`))}
        onCancel={() => setDialog(null)}
      />
    </>
  );
}

export default function PlanDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
