'use client';

import Link from 'next/link';
import { StatusFrom, formatDate, formatDateTime } from '@growthplug-care/shared-ui';
import type { AssessmentSummary, CarePlanSummary, ObservationView } from '@growthplug-care/shared-types';
import { CARE_PLAN_STATUS_TONES, REVIEW_STATE_TONES, RISK_LEVEL_TONES } from '../../constants/care';

export function PlansCard({ plans, canWrite, onWrite }: { plans: CarePlanSummary[]; canWrite: boolean; onWrite: () => void }) {
  const visible = plans.filter((plan) => plan.status !== 'ARCHIVED');
  return (
    <div className="card">
      <div className="row between"><h3 style={{ margin: 0 }}>Care plans</h3>{canWrite ? <button type="button" className="btn small" onClick={onWrite}>Write a plan</button> : null}</div>
      {!visible.length ? <p className="muted" style={{ marginBottom: 0 }}>No care plan is in use or waiting for approval.</p> : (
        <ul className="timeline">
          {visible.map((plan) => (
            <li key={plan.id} style={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ flex: 1, minWidth: 180 }}>
                <Link href={`/care/plans/detail/?id=${plan.id}`}><strong>{plan.domain}</strong></Link>
                <div className="cell-sub">{plan.reference} · version {plan.versionNumber}{plan.reviewDate ? ` · review ${formatDate(plan.reviewDate)}` : ''}</div>
              </div>
              <div className="row"><StatusFrom map={CARE_PLAN_STATUS_TONES} value={plan.status} />{plan.reviewState === 'OVERDUE' || plan.reviewState === 'DUE_SOON' ? <StatusFrom map={REVIEW_STATE_TONES} value={plan.reviewState} /> : null}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AssessmentsCard({ latest, history, canRecord, onRecord }: { latest: AssessmentSummary[]; history: AssessmentSummary[]; canRecord: boolean; onRecord: () => void }) {
  return (
    <div className="card">
      <div className="row between"><h3 style={{ margin: 0 }}>Assessments</h3>{canRecord ? <button type="button" className="btn small" onClick={onRecord}>Record an assessment</button> : null}</div>
      {!latest.length ? <p className="muted" style={{ marginBottom: 0 }}>No assessment has been recorded.</p> : (
        <ul className="timeline">
          {latest.map((row) => (
            <li key={row.id} style={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ flex: 1, minWidth: 180 }}>
                <strong>{row.typeLabel}</strong>
                <div className="cell-sub">{formatDate(row.assessedAt)} · {row.assessorName}{row.score !== null ? ` · score ${row.score}` : ''}{row.bandLabel ? ` · ${row.bandLabel}` : ''}</div>
                {row.nextDueAt ? <div className="cell-sub">Next due {formatDate(row.nextDueAt)}</div> : null}
              </div>
              <div className="row">{row.riskLevel ? <StatusFrom map={RISK_LEVEL_TONES} value={row.riskLevel} /> : null}{row.dueState === 'OVERDUE' || row.dueState === 'DUE_SOON' ? <StatusFrom map={REVIEW_STATE_TONES} value={row.dueState} /> : null}</div>
            </li>
          ))}
        </ul>
      )}
      {history.length > latest.length ? (
        <details>
          <summary style={{ cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>Earlier assessments</summary>
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Date</th><th scope="col">Assessment</th><th scope="col">Score</th><th scope="col">Level</th></tr></thead>
              <tbody>
                {history.map((row) => <tr key={row.id}><td>{formatDate(row.assessedAt)}</td><td>{row.typeLabel}</td><td>{row.score ?? '–'}</td><td>{row.riskLevel ? RISK_LEVEL_TONES[row.riskLevel].label : '–'}</td></tr>)}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </div>
  );
}

export function FlaggedCard({ flagged }: { flagged: ObservationView[] }) {
  if (!flagged.length) return null;
  return (
    <div className="card">
      <h3>Flagged readings (last 14 days)</h3>
      <ul className="timeline">
        {flagged.map((row) => (
          <li key={row.id}><time>{formatDateTime(row.recordedAt)}</time><div><strong>{row.flagReason}</strong><div className="cell-sub">Recorded by {row.recordedByName}</div></div></li>
        ))}
      </ul>
    </div>
  );
}
