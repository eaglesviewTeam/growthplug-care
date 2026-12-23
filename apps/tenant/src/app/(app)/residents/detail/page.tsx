'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { RESIDENT_RESUSCITATION_LABELS, type ActivityView, type ResidentDetail, type ResidentStatus } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, formatDate, formatDateTime } from '@growthplug-care/shared-ui';
import { AssessmentLinksCard } from '../../../../components/residents/AssessmentLinksCard';
import { ResidentAvatar } from '../../../../components/residents/ResidentAvatar';
import { CarePlanPanel } from '../../../../components/care/CarePlanPanel';
import { AccessHistoryCard } from '../../../../components/residents/AccessHistoryCard';
import { ContactsCard } from '../../../../components/residents/ContactsCard';
import { Paged } from '../../../../components/Paged';
import { EntriesCard } from '../../../../components/residents/EntriesCard';
import { MoveRoomPanel } from '../../../../components/residents/MoveRoomPanel';
import { ReadinessChecklist } from '../../../../components/residents/ReadinessChecklist';
import { ResidentEvidence } from '../../../../components/residents/ResidentEvidence';
import { ResidentProfilePanel } from '../../../../components/residents/ResidentProfilePanel';
import { ResidentStepper } from '../../../../components/residents/ResidentStepper';
import { TransitionPanel } from '../../../../components/residents/TransitionPanel';
import { RESIDENT_STATUS_TONES, RETURN_BUTTON_LABEL, TRANSITION_BUTTON_LABELS } from '../../../../constants/residents';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

const LIVING: ResidentStatus[] = ['ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL'];

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  return <div><div className="muted small-text">{label}</div><strong>{value || <span className="muted">Not recorded</span>}</strong></div>;
}

function DetailView() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get('id') ?? '';
  // A to-do link says which part of the page to open, such as ?focus=profile.
  const focus = params.get('focus');
  const [detail, setDetail] = useState<ResidentDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState(false);
  const [writingPlan, setWritingPlan] = useState(false);
  const canWritePlan = usePermission('clinical:edit', detail?.careHomeId);
  const [target, setTarget] = useState<ResidentStatus | null>(null);
  const [activity, setActivity] = useState<ActivityView[]>([]);
  const canAddEvidence = usePermission('evidence:create', detail?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.residents.get(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
    services.residents.activity(id).then(setActivity).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    if (!detail || !focus) return;
    if (focus === 'profile' && detail.permissions.canEdit) setEditing(true);
    if (focus === 'contacts') document.getElementById('family-and-contacts')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [detail?.id, focus]); // eslint-disable-line react-hooks/exhaustive-deps

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/residents/manage/">Back to residents</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = detail;
  const living = LIVING.includes(detail.status);
  const pending = ['ENQUIRY', 'ASSESSMENT', 'OFFERED'].includes(detail.status);
  const buttonFor = (next: ResidentStatus) => (next === 'ADMITTED' && detail.status !== 'OFFERED' ? RETURN_BUTTON_LABEL : TRANSITION_BUTTON_LABELS[next]);
  const primary = detail.allowedTransitions.find((next) => ['ASSESSMENT', 'OFFERED', 'ADMITTED'].includes(next));
  const others = detail.allowedTransitions.filter((next) => next !== primary);

  return (
    <>
      <div className="alert b" role="note" style={{ marginBottom: '1rem' }}>Personal and health information: access is recorded.</div>
      <PageHeader
        title={`${detail.displayName} · ${detail.reference}`}
        subtitle={`${detail.careHomeName}${detail.ageYears !== null ? ` · ${detail.ageYears} years old` : ''}${detail.roomName ? ` · room ${detail.roomName}` : ''}`}
        actions={
          <>
            <Link href="/residents/manage/" className="btn">Back</Link>
            {permissions.canEdit ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit profile</button> : null}
            {living && canWritePlan ? <button type="button" className="btn" onClick={() => setWritingPlan(true)}>Care plan</button> : null}
            {permissions.canAssign && living ? <button type="button" className="btn" onClick={() => setMoving(true)}>Move room</button> : null}
            {others.map((next) => <button key={next} type="button" className={`btn ${['DISCHARGED', 'DECEASED', 'DECLINED'].includes(next) ? 'danger' : ''}`} onClick={() => setTarget(next)}>{buttonFor(next)}</button>)}
            {primary ? <button type="button" className="btn primary" onClick={() => setTarget(primary)}>{buttonFor(primary)}</button> : null}
          </>
        }
      />
      <div className="card"><div className="row" style={{ gap: '1rem', alignItems: 'center' }}><ResidentAvatar name={detail.displayName} photoEvidenceId={detail.photoEvidenceId} size={88} /><div className="grow"><ResidentStepper status={detail.status} /></div></div></div>

      <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', margin: '1rem 0' }}>
        {detail.allergies.length ? <span className="badge r">Allergies: {detail.allergies.join(', ')}</span> : <span className="badge n">No allergies recorded</span>}
        <span className={`badge ${detail.resuscitationStatus === 'NOT_RECORDED' ? 'a' : 'b'}`}>{RESIDENT_RESUSCITATION_LABELS[detail.resuscitationStatus]}</span>
        {detail.dolsInPlace ? <span className={`badge ${detail.dolsExpiringSoon ? 'a' : 'n'}`}>Deprivation of liberty authorisation{detail.dolsExpiry ? ` ends ${formatDate(detail.dolsExpiry)}` : ''}</span> : null}
        {detail.lackOfCapacity ? <span className="badge n">Lacks capacity for some decisions</span> : null}
        {living && !detail.hasEmergencyContact ? <span className="badge a">No emergency contact</span> : null}
      </div>

      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">Stage</div><StatusFrom map={RESIDENT_STATUS_TONES} value={detail.status} /></div>
              <Fact label="Key worker" value={detail.keyWorkerName} />
              <Fact label="Moved in" value={detail.admissionDate ? formatDate(detail.admissionDate) : null} />
              {detail.dischargeDate ? <Fact label={detail.status === 'DECEASED' ? 'Date of death' : 'Left on'} value={formatDate(detail.dischargeDate)} /> : null}
              <Fact label="Funding" value={detail.fundingType} />
            </div>
            {detail.dischargeReason ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}><strong>{detail.status === 'DECLINED' ? 'Why the place was declined: ' : 'Notes: '}</strong>{detail.dischargeReason}</p> : null}
          </div>
          <div className="card">
            <h3>About them</h3>
            <div className="grid auto" style={{ gap: '1rem' }}>
              <Fact label="Likes to be called" value={detail.preferredName} />
              <Fact label="Date of birth" value={detail.dateOfBirth ? formatDate(detail.dateOfBirth) : null} />
              <Fact label="Gender" value={detail.gender} />
              <Fact label="NHS number" value={detail.nhsNumber ?? detail.nhsNumberMasked} />
              <Fact label="GP" value={[detail.gpName, detail.gpPractice].filter(Boolean).join(' · ') || null} />
              <Fact label="GP phone" value={detail.gpPhone} />
              <Fact label="Religion" value={detail.religion} />
              <Fact label="Cultural needs" value={detail.culturalNeeds} />
            </div>
            {detail.medicalConditions ? <p style={{ whiteSpace: 'pre-wrap' }}><strong>Medical conditions:</strong> {detail.medicalConditions}</p> : null}
            {detail.mobility ? <p style={{ whiteSpace: 'pre-wrap' }}><strong>Mobility:</strong> {detail.mobility}</p> : null}
            {detail.communicationNeeds ? <p style={{ whiteSpace: 'pre-wrap' }}><strong>How they communicate:</strong> {detail.communicationNeeds}</p> : null}
            {detail.previousAddress ? <p><strong>Previous address:</strong> {detail.previousAddress}</p> : null}
            {detail.notes ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}><strong>Other notes:</strong> {detail.notes}</p> : null}
          </div>
          <ContactsCard resident={detail} onChanged={load} />
          <EntriesCard resident={detail} />
        </div>

        <div className="stack">
          {pending ? (
            <div className="card">
              <h3>Before admission</h3>
              <ReadinessChecklist readiness={detail.readiness} residentId={detail.id} />
              {!detail.readiness.ready ? <p className="muted small-text" style={{ marginBottom: 0 }}>Add what is missing under “Family and contacts” and in the care records, or a manager can admit with a reason.</p> : null}
            </div>
          ) : null}
          <div className="card">
            <h3>Room history</h3>
            {!detail.allocations.length ? <p className="muted" style={{ marginBottom: 0 }}>No room yet.</p> : (
              <ul className="timeline" style={{ marginBottom: 0 }}>
                {detail.allocations.map((allocation) => (
                  <li key={allocation.id}>
                    <time>{formatDate(allocation.fromDate)}{allocation.toDate ? ` to ${formatDate(allocation.toDate)}` : ' to now'}</time>
                    <div><strong>Room {allocation.roomName}</strong>{allocation.reason ? <div className="cell-sub">{allocation.reason}</div> : null}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <AssessmentLinksCard residentId={detail.id} careHomeId={detail.careHomeId} />
          <ResidentEvidence residentId={detail.id} canAdd={canAddEvidence && permissions.canEdit} />
          {permissions.canSeeAccessHistory ? <AccessHistoryCard residentId={detail.id} /> : null}
          <div className="card">
            <h3>Status history</h3>
            {!activity.length ? <p className="muted" style={{ marginBottom: 0 }}>Nothing yet.</p> : (
              <Paged items={activity}>{(page) => (
                <ul className="timeline" style={{ marginBottom: 0 }}>
                  {page.map((entry) => <li key={entry.id}><time>{formatDateTime(entry.createdAt)}</time><div><strong>{entry.authorName}</strong><div>{entry.body}</div></div></li>)}
                </ul>
              )}</Paged>
            )}
          </div>
        </div>
      </div>
      {editing ? <ResidentProfilePanel resident={detail} onClose={() => setEditing(false)} onSaved={setDetail} /> : null}
      {writingPlan ? <CarePlanPanel resident={{ id: detail.id, name: detail.displayName, reference: detail.reference }} onClose={() => setWritingPlan(false)} onSaved={(plan) => router.push(`/care/plans/detail/?id=${plan.id}`)} /> : null}
      {moving ? <MoveRoomPanel resident={detail} onClose={() => setMoving(false)} onDone={(saved) => { setDetail(saved); load(); }} /> : null}
      {target ? <TransitionPanel resident={detail} target={target} onClose={() => setTarget(null)} onDone={(saved) => { setDetail(saved); load(); }} /> : null}
    </>
  );
}

export default function ResidentDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
