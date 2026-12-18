'use client';

import { useState } from 'react';
import { CQC_DOMAIN_LABELS } from '../../constants/cqc';
import { formatDate, StatusBadge, toast } from '@growthplug-care/shared-ui';
import type { InspectionOutcomeView, InspectionReportAnalysis, SuggestedReportAction } from '@growthplug-care/shared-types';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

const PRIORITY_TONES = { CRITICAL: 'r', HIGH: 'r', MEDIUM: 'a', LOW: 'n' } as const;
const dueDateIn = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

/**
 * Asks AI to read the attached inspection report and suggest the actions it calls for. The manager ticks the ones they
 * want and they are raised as ordinary actions linked to this report; nothing is created until they do.
 */
export function ReportReaderPanel({ outcome, canRaise, onRaised }: { outcome: InspectionOutcomeView; canRaise: boolean; onRaised: () => void }) {
  const [analysis, setAnalysis] = useState<InspectionReportAnalysis | null>(null);
  const [reading, setReading] = useState(false);
  const [chosen, setChosen] = useState<Set<number>>(new Set());
  const [raising, setRaising] = useState(false);

  async function read() {
    setReading(true);
    try {
      const result = await services.cqc.readOutcomeReport(outcome.id);
      setAnalysis(result);
      setChosen(new Set(result.suggestedActions.map((_, index) => index)));
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setReading(false);
    }
  }

  async function raiseChosen() {
    if (!analysis) return;
    setRaising(true);
    let raised = 0;
    for (const [index, action] of analysis.suggestedActions.entries()) {
      if (!chosen.has(index)) continue;
      try {
        await services.actions.create(payloadFor(outcome, action));
        raised++;
      } catch (error) {
        toast(`“${action.title}”: ${messageOf(error)}`, 'error');
      }
    }
    setRaising(false);
    if (raised) {
      toast(`${raised} action${raised === 1 ? '' : 's'} raised from this report.`);
      setAnalysis(null);
      onRaised();
    }
  }

  const toggle = (index: number) => setChosen((current) => { const next = new Set(current); if (next.has(index)) next.delete(index); else next.add(index); return next; });

  return (
    <section aria-label="Read the report with AI" className="card" style={{ marginBottom: '1rem' }}>
      <div className="row between" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
        <div>
          <h3 style={{ margin: 0 }}>Read the report with AI</h3>
          <p className="muted small-text" style={{ margin: '.2rem 0 0' }}>Reads the attached PDF or text report and suggests improvement actions for you to approve.</p>
        </div>
        <button type="button" className="btn" disabled={reading} onClick={read}>{reading ? 'Reading the report…' : analysis ? 'Read it again' : 'Read the report'}</button>
      </div>
      {analysis ? (
        <div className="stack" style={{ marginTop: '1rem' }}>
          <p style={{ margin: 0 }}>{analysis.summary}</p>
          {analysis.findings.map((finding, index) => (
            <div key={index}>
              <strong>{finding.keyQuestion ? CQC_DOMAIN_LABELS[finding.keyQuestion] : 'General'}</strong>
              <ul style={{ margin: '.2rem 0 0', paddingLeft: '1.1rem' }}>{finding.points.map((point) => <li key={point}>{point}</li>)}</ul>
            </div>
          ))}
          <h4 style={{ marginBottom: 0 }}>Suggested actions</h4>
          {analysis.suggestedActions.length ? analysis.suggestedActions.map((action, index) => (
            <label key={action.title} className="card" style={{ display: 'flex', gap: '.7rem', alignItems: 'flex-start', cursor: canRaise ? 'pointer' : 'default' }}>
              {canRaise ? <input type="checkbox" checked={chosen.has(index)} onChange={() => toggle(index)} style={{ marginTop: '.3rem' }} /> : null}
              <span style={{ minWidth: 0 }}>
                <strong>{action.title}</strong>{' '}
                <StatusBadge tone={PRIORITY_TONES[action.priority]}>{action.priority.toLowerCase()}</StatusBadge>
                <span className="muted small-text" style={{ display: 'block' }}>{action.keyQuestion ? `${CQC_DOMAIN_LABELS[action.keyQuestion]} · ` : ''}due about {formatDate(dueDateIn(action.dueInDays))}</span>
                <span className="small-text" style={{ display: 'block', overflowWrap: 'anywhere' }}>{action.description}</span>
              </span>
            </label>
          )) : <p className="muted">The report does not call for any actions.</p>}
          <p className="muted small-text" role="note">{analysis.notice} Read by {analysis.provider} from {analysis.sources.join(', ')}.</p>
          {canRaise && analysis.suggestedActions.length ? <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn primary" disabled={raising || !chosen.size} onClick={raiseChosen}>{raising ? 'Raising…' : `Raise ${chosen.size} chosen action${chosen.size === 1 ? '' : 's'}`}</button></div> : null}
        </div>
      ) : null}
    </section>
  );
}

function payloadFor(outcome: InspectionOutcomeView, action: SuggestedReportAction) {
  return {
    sourceType: 'INSPECTION',
    sourceId: outcome.id,
    careHomeId: outcome.careHomeId,
    title: action.title,
    description: action.description,
    priority: action.priority,
    riskLevel: action.priority,
    rootCause: action.rootCause || undefined,
    actionPlan: action.actionPlan || undefined,
    verificationRequirements: action.verificationRequirements || undefined,
    dueDate: dueDateIn(action.dueInDays),
  };
}
