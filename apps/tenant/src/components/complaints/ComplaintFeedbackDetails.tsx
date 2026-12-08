'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ANSWER_LABELS, type ComplaintDetail } from '@growthplug-care/shared-types';
import { RISK_LEVEL_TONES, SelectField, StatusFrom, TextAreaField, toast } from '@growthplug-care/shared-ui';
import { RESOLVED_OPTIONS } from '../../constants/feedback';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

const answer = (value: string | null) => (value ? ANSWER_LABELS[value] ?? value : '—');
const yesNo = (value: boolean | null) => (value === null ? 'Not decided' : value ? 'Yes' : 'No');

/** What the feedback form recorded: who gave it, how it arrived and how serious it is. */
export function ComplaintFeedbackDetails({ complaint }: { complaint: ComplaintDetail }) {
  const facts: Array<[string, React.ReactNode]> = [
    ['From', complaint.providerType ?? '—'],
    ['Arrived by', complaint.channel ?? '—'],
    ['Received by', complaint.receivedByName ?? '—'],
    ['Severity', complaint.severity ? <StatusFrom map={RISK_LEVEL_TONES} value={complaint.severity} /> : '—'],
    ['Related incident', complaint.relatedIncidentId ? <Link href={`/incidents/detail/?id=${complaint.relatedIncidentId}`}>{complaint.relatedIncidentReference ?? 'Open incident'}</Link> : 'None'],
    ['Investigation needed', yesNo(complaint.investigationRequired)],
    ['Duty of candour', answer(complaint.dutyOfCandour)],
    ['Notifiable', answer(complaint.notifiable)],
    ['Acknowledged by', complaint.acknowledgementMethod ?? '—'],
  ];
  return (
    <div className="card">
      <h3>Feedback details</h3>
      <dl className="grid auto" style={{ gap: '.8rem', margin: 0 }}>
        {facts.map(([label, value]) => <div key={label}><dt className="muted small-text">{label}</dt><dd style={{ margin: 0 }}><strong>{value}</strong></dd></div>)}
      </dl>
      {complaint.actionsAlreadyTaken ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}><strong>Already done:</strong> {complaint.actionsAlreadyTaken}</p> : null}
    </div>
  );
}

/** Whether it was resolved, and what was learned, recorded as the complaint closes. */
export function ComplaintClosureCard({ complaint, canEdit, onSaved }: { complaint: ComplaintDetail; canEdit: boolean; onSaved: (detail: ComplaintDetail) => void }) {
  const [resolvedState, setResolvedState] = useState(complaint.resolvedState ?? '');
  const [lessons, setLessons] = useState(complaint.lessonsLearned ?? '');
  const [busy, setBusy] = useState(false);
  const changed = resolvedState !== (complaint.resolvedState ?? '') || lessons !== (complaint.lessonsLearned ?? '');

  async function save() {
    setBusy(true);
    try {
      onSaved(await services.complaints.update(complaint.id, { ...(resolvedState ? { resolvedState } : {}), lessonsLearned: lessons }));
      toast('Resolution saved.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!canEdit) {
    return (
      <div className="card">
        <h3>Resolution and closure</h3>
        <p style={{ margin: 0 }}><strong>Resolved:</strong> {answer(complaint.resolvedState)}</p>
        {complaint.lessonsLearned ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}><strong>Lessons learned:</strong> {complaint.lessonsLearned}</p> : null}
      </div>
    );
  }
  return (
    <div className="card">
      <h3>Resolution and closure</h3>
      <SelectField label="Was it resolved?" value={resolvedState} onChange={setResolvedState} options={RESOLVED_OPTIONS} placeholder="Not yet" />
      <TextAreaField label="Lessons learned" value={lessons} onChange={setLessons} rows={3} hint="Add a full lesson learned from an action to share it with other homes." />
      <button type="button" className="btn small" onClick={save} disabled={busy || !changed}>{busy ? 'Saving…' : 'Save'}</button>
    </div>
  );
}
