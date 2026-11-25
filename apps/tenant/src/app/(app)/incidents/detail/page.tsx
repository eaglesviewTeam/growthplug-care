'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, IncidentDetail } from '@growthplug-care/shared-types';
import { ACTION_STATUS_TONES, PageHeader, RISK_LEVEL_TONES, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { RaiseActionPanel } from '../../../../components/actions/RaiseActionPanel';
import { IncidentEvidence } from '../../../../components/incidents/IncidentEvidence';
import { IncidentStepper } from '../../../../components/incidents/IncidentStepper';
import { IncidentWorkflowDialog } from '../../../../components/incidents/IncidentWorkflowDialog';
import { ReportIncidentPanel } from '../../../../components/incidents/ReportIncidentPanel';
import { INCIDENT_KIND_LABELS, INCIDENT_PERSON_TYPE_LABELS, INCIDENT_STATUS_TONES } from '../../../../constants/incidents';
import type { IncidentDialogMode } from '../../../../interfaces/incident.interface';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <div style={{ marginTop: '1rem' }}><div className="muted small-text">{title}</div><div style={{ whiteSpace: 'pre-wrap' }}>{children}</div></div>;
}

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [incident, setIncident] = useState<IncidentDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [dialog, setDialog] = useState<IncidentDialogMode | null>(null);
  const [editing, setEditing] = useState(false);
  const [raising, setRaising] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    services.incidents.get(id).then(setIncident).catch((error) => setProblem(messageOf(error)));
    services.incidents.activity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function startTriage() {
    setBusy(true);
    try {
      setIncident(await services.incidents.startTriage(id));
      toast('Triage started.');
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.incidents.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/incidents/">Back to incidents</Link></p></div>;
  if (!incident) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = incident;
  const isOpen = incident.status !== 'CLOSED';

  return (
    <>
      <PageHeader
        title={incident.title}
        subtitle={`${incident.reference} · ${incident.careHomeName} · ${INCIDENT_KIND_LABELS[incident.kind]}`}
        actions={
          <>
            <Link href="/incidents/" className="btn">Back</Link>
            {permissions.canEdit ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit report</button> : null}
            {permissions.canStartTriage ? <button type="button" className="btn" disabled={busy} onClick={startTriage}>Start triage</button> : null}
            {permissions.canCompleteTriage ? <button type="button" className="btn primary" onClick={() => setDialog('triage')}>Finish triage</button> : null}
            {permissions.canSubmitInvestigation ? <button type="button" className="btn primary" onClick={() => setDialog('investigation')}>Submit investigation</button> : null}
            {permissions.canReview ? <><button type="button" className="btn primary" onClick={() => setDialog('approve')}>Approve</button><button type="button" className="btn danger" onClick={() => setDialog('return')}>Send back</button></> : null}
            {permissions.canClose ? <button type="button" className="btn primary" onClick={() => setDialog('close')}>Close incident</button> : null}
          </>
        }
      />
      {incident.escalatedAt && isOpen ? <div className="alert r" role="status"><span><strong>Escalated.</strong> This was serious enough to be passed to senior people straight away.</span></div> : null}
      {incident.requiresExternalReview ? <div className="alert a" role="status"><span><strong>Check who must be told.</strong> This may need reporting to the regulator or another organisation. Record it under “Told to other organisations” when it is done.</span></div> : null}
      {incident.isTriageLate ? <div className="alert a" role="status"><span>Nobody has picked this up yet.</span></div> : null}
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <IncidentStepper status={incident.status} />
            <div className="grid auto" style={{ gap: '1rem', alignItems: 'center', marginTop: '1rem' }}>
              <div><div className="muted small-text">Status</div><StatusFrom map={INCIDENT_STATUS_TONES} value={incident.status} /></div>
              <div><div className="muted small-text">Severity</div><StatusFrom map={RISK_LEVEL_TONES} value={incident.severity} /></div>
              <div><div className="muted small-text">Category</div><strong>{incident.categoryName}</strong></div>
              <div><div className="muted small-text">Happened</div><strong>{formatDateTime(incident.incidentAt)}</strong></div>
              <div><div className="muted small-text">Reported by</div><strong>{incident.reporterName}</strong><div className="cell-sub">{formatDateTime(incident.reportedAt)}</div></div>
              <div><div className="muted small-text">Investigator</div><strong>{incident.investigatorName ?? 'Not assigned yet'}</strong></div>
            </div>
            {incident.location ? <Section title="Where">{incident.location}</Section> : null}
            <Section title="What happened">{incident.description}</Section>
            {incident.immediateActions ? <Section title="Done straight away">{incident.immediateActions}</Section> : null}
            {incident.injuryDetails ? <Section title="Injury or effect">{incident.injuryDetails}</Section> : null}
            {incident.potentialConsequences ? <Section title="What could have happened">{incident.potentialConsequences}</Section> : null}
          </div>

          {incident.peopleInvolved.length || incident.witnesses.length ? (
            <div className="card">
              {incident.peopleInvolved.length ? (
                <>
                  <h3>People involved</h3>
                  <ul className="timeline">{incident.peopleInvolved.map((person, index) => <li key={index}><div><strong>{person.name}</strong><div className="cell-sub">{INCIDENT_PERSON_TYPE_LABELS[person.type]}{person.role ? ` · ${person.role}` : ''}</div></div></li>)}</ul>
                </>
              ) : null}
              {incident.witnesses.length ? (
                <>
                  <h3>Witnesses</h3>
                  <ul className="timeline">{incident.witnesses.map((witness, index) => <li key={index}><div><strong>{witness.name}</strong>{witness.contact ? <div className="cell-sub">{witness.contact}</div> : null}{witness.statement ? <div>“{witness.statement}”</div> : null}</div></li>)}</ul>
                </>
              ) : null}
            </div>
          ) : null}

          {incident.investigationFindings || incident.rootCause ? (
            <div className="card">
              <h3>Investigation</h3>
              {incident.investigationFindings ? <Section title="What was found">{incident.investigationFindings}</Section> : null}
              {incident.rootCause ? <Section title="Root cause">{incident.rootCause}</Section> : null}
              {incident.lessonsLearned ? <Section title="Lessons learned">{incident.lessonsLearned}</Section> : null}
            </div>
          ) : null}

          <div className="card">
            <div className="row between"><h3 style={{ margin: 0 }}>Told to other organisations</h3>{permissions.canEdit ? <button type="button" className="btn small" onClick={() => setEditing(true)}>Add or change</button> : null}</div>
            {incident.externalNotifications.length ? (
              <ul className="timeline">
                {incident.externalNotifications.map((entry, index) => <li key={index}><time>{formatDate(entry.notifiedAt)}</time><div><strong>{entry.agency}</strong>{entry.reference ? <div className="cell-sub">Reference {entry.reference}</div> : null}{entry.body ? <div>{entry.body}</div> : null}</div></li>)}
              </ul>
            ) : <p className="muted small-text" style={{ marginBottom: 0 }}>Nobody outside the home has been told yet.</p>}
          </div>

          {incident.status === 'CLOSED' ? (
            <div className="alert g"><span><strong>Closed</strong> by {incident.closedByName ?? 'a manager'} on {formatDate(incident.closedAt)}{incident.closureComments ? ` — “${incident.closureComments}”` : ''}</span></div>
          ) : null}
        </div>

        <div className="stack">
          <div className="card">
            <div className="row between"><h3 style={{ margin: 0 }}>Corrective actions</h3>{permissions.canRaiseAction ? <button type="button" className="btn small" onClick={() => setRaising(true)}>Raise an action</button> : null}</div>
            {incident.linkedActions.length ? (
              <ul className="timeline">
                {incident.linkedActions.map((action) => <li key={action.id}><div className="grow"><Link href={`/actions/detail/?id=${action.id}`}>{action.title}</Link><div className="cell-sub">{action.reference}</div></div><StatusFrom map={ACTION_STATUS_TONES} value={action.status} /></li>)}
              </ul>
            ) : <p className="muted small-text" style={{ marginBottom: 0 }}>No actions have been raised.</p>}
          </div>
          <IncidentEvidence incidentId={id} careHomeId={incident.careHomeId} canAdd={isOpen} />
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
      {dialog ? <IncidentWorkflowDialog incident={incident} mode={dialog} onClose={() => setDialog(null)} onDone={load} /> : null}
      {editing ? <ReportIncidentPanel existing={incident} onClose={() => setEditing(false)} onSaved={load} /> : null}
      {raising ? <RaiseActionPanel seed={{ sourceType: 'INCIDENT', sourceId: incident.id, careHomeId: incident.careHomeId, title: `Put right: ${incident.title}`.slice(0, 160), priority: incident.severity, sourceLabel: `${incident.reference} · ${incident.title}` }} onClose={() => setRaising(false)} onRaised={load} /> : null}
    </>
  );
}

export default function IncidentDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
