'use client';

import { useEffect, useState } from 'react';
import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import type { IncidentDetail, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import { SEVERITY_HINTS } from '../../constants/incidents';
import type { IncidentDialogMode } from '../../interfaces/incident.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { useAuthStore } from '../../store/auth.store';

interface IncidentWorkflowDialogProps {
  incident: IncidentDetail;
  mode: IncidentDialogMode;
  onClose: () => void;
  onDone: () => void;
}

const TITLES: Record<IncidentDialogMode, string> = {
  triage: 'Finish triage',
  investigation: 'Submit the investigation',
  approve: 'Approve the investigation',
  return: 'Send the investigation back',
  close: 'Close this incident',
};

/** One dialog for every step that needs the person to write or choose something first. */
export function IncidentWorkflowDialog({ incident, mode, onClose, onDone }: IncidentWorkflowDialogProps) {
  const me = useAuthStore((state) => state.profile);
  const canListPeople = usePermission('user:view');
  const [people, setPeople] = useState<UserView[]>([]);
  const [severity, setSeverity] = useState<string>(incident.severity);
  const [investigatorId, setInvestigatorId] = useState(incident.investigatorId ?? '');
  const [text, setText] = useState('');
  const [rootCause, setRootCause] = useState(incident.rootCause ?? '');
  const [lessons, setLessons] = useState(incident.lessonsLearned ?? '');
  const [findings, setFindings] = useState(incident.investigationFindings ?? '');
  const [raise, setRaise] = useState(false);
  const [actionTitle, setActionTitle] = useState(`Put right: ${incident.title}`.slice(0, 160));
  const [actionDue, setActionDue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const canRaise = usePermission('correctiveAction:create', incident.careHomeId);

  useEffect(() => {
    if (mode === 'triage' && canListPeople) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus === 'ACTIVE'))).catch(() => undefined);
  }, [mode, canListPeople]);

  async function confirm() {
    setError('');
    if (mode === 'triage' && !investigatorId) return setError('Choose who will investigate.');
    if (mode === 'investigation' && (findings.trim().length < 3 || rootCause.trim().length < 3)) return setError('Write what was found and the root cause.');
    if ((mode === 'return' || mode === 'close') && text.trim().length < 3) return setError('Please add a few words.');
    setBusy(true);
    try {
      if (mode === 'triage') await services.incidents.completeTriage(incident.id, { severity, severityConfirmed: true, investigatorId, notes: text || undefined });
      else if (mode === 'investigation') await services.incidents.submitInvestigation(incident.id, { findings, rootCause, lessonsLearned: lessons || undefined });
      else if (mode === 'close') await services.incidents.close(incident.id, text);
      else await services.incidents.review(incident.id, { decision: mode === 'approve' ? 'APPROVE' : 'RETURN', comments: text || undefined, raiseAction: mode === 'approve' && raise ? { title: actionTitle, dueDate: actionDue || undefined } : undefined });
      toast(mode === 'return' ? 'Sent back to the investigator.' : mode === 'close' ? 'Incident closed.' : 'Done.');
      onDone();
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  const peopleOptions = people.map((person) => ({ value: person.id, label: person.displayName }));
  if (me && !peopleOptions.some((option) => option.value === me.id)) peopleOptions.unshift({ value: me.id, label: `${me.displayName} (me)` });

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={TITLES[mode]} style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
        <h2>{TITLES[mode]}</h2>
        {mode === 'triage' ? (
          <>
            <SelectField label="How serious is it?" value={severity} onChange={setSeverity} options={RISK_LEVEL_OPTIONS} hint={SEVERITY_HINTS[severity]} required />
            <SelectField label="Who will investigate?" value={investigatorId} onChange={setInvestigatorId} options={peopleOptions} placeholder="Choose a person" required />
            <TextAreaField label="Notes (optional)" value={text} onChange={setText} rows={2} />
          </>
        ) : null}
        {mode === 'investigation' ? (
          <>
            <TextAreaField label="What did the investigation find?" value={findings} onChange={setFindings} rows={4} required />
            <TextAreaField label="Root cause" value={rootCause} onChange={setRootCause} rows={3} hint="The underlying reason this happened." required />
            <TextAreaField label="Lessons learned (optional)" value={lessons} onChange={setLessons} rows={3} />
          </>
        ) : null}
        {mode === 'approve' ? (
          <>
            <TextAreaField label="Comment (optional)" value={text} onChange={setText} rows={2} />
            {canRaise ? (
              <>
                <CheckboxField label="Raise a corrective action now" checked={raise} onChange={setRaise} />
                {raise ? (
                  <>
                    <TextField label="Action title" value={actionTitle} onChange={setActionTitle} maxLength={160} />
                    <TextField label="Due date (optional)" type="date" value={actionDue} onChange={setActionDue} hint="Left empty, it follows the incident's severity." />
                  </>
                ) : null}
              </>
            ) : null}
          </>
        ) : null}
        {mode === 'return' ? <TextAreaField label="What needs more work?" value={text} onChange={setText} rows={3} required /> : null}
        {mode === 'close' ? (
          <>
            <TextAreaField label="Closing comment" value={text} onChange={setText} rows={3} required />
            {incident.linkedActions.some((action) => !['VERIFIED', 'CLOSED', 'CANCELLED'].includes(action.status)) ? <div className="alert a">Some corrective actions are still open. They must be finished or cancelled before this can close.</div> : null}
          </>
        ) : null}
        {error ? <div className="alert r" role="alert">{error}</div> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className={`btn ${mode === 'return' ? 'danger' : 'primary'}`} onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : mode === 'return' ? 'Send back' : mode === 'close' ? 'Close incident' : 'Continue'}</button>
        </div>
      </div>
    </div>
  );
}
