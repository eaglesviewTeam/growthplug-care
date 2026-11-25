import type { IncidentStatus } from '@growthplug-care/shared-types';

export type IncidentTransition = 'START_TRIAGE' | 'COMPLETE_TRIAGE' | 'SUBMIT_INVESTIGATION' | 'APPROVE_REVIEW' | 'RETURN_REVIEW' | 'CLOSE';

/** Where each step may start and where it ends. */
export const INCIDENT_TRANSITIONS: Record<IncidentTransition, { from: IncidentStatus[]; to: IncidentStatus }> = {
  START_TRIAGE: { from: ['REPORTED'], to: 'TRIAGE' },
  COMPLETE_TRIAGE: { from: ['REPORTED', 'TRIAGE'], to: 'INVESTIGATION' },
  SUBMIT_INVESTIGATION: { from: ['INVESTIGATION'], to: 'REVIEW' },
  APPROVE_REVIEW: { from: ['REVIEW'], to: 'ACTION_MANAGEMENT' },
  RETURN_REVIEW: { from: ['REVIEW'], to: 'INVESTIGATION' },
  CLOSE: { from: ['ACTION_MANAGEMENT'], to: 'CLOSED' },
};

export interface TransitionContext {
  actorId: string;
  /** The investigator on the incident now, or being chosen in this request. */
  investigatorId: string | null;
  /** Whether the investigator being chosen may edit incidents in the home. Only checked at triage. */
  investigatorCanEdit?: boolean;
  severityConfirmed?: boolean;
  findings?: string | null;
  rootCause?: string | null;
  comments?: string | null;
  /** Actions raised from the incident that are still open. */
  unsettledActionCount?: number;
}

/** The status a step leads to, or null when the incident is not in a status that allows it. */
export function nextIncidentStatus(transition: IncidentTransition, from: IncidentStatus): IncidentStatus | null {
  const rule = INCIDENT_TRANSITIONS[transition];
  return rule.from.includes(from) ? rule.to : null;
}

const blank = (value: string | null | undefined) => !value || !value.trim();

/** Everything that stops a step from going ahead, in plain words. Empty means it may proceed. */
export function transitionProblems(transition: IncidentTransition, context: TransitionContext): string[] {
  const problems: string[] = [];
  switch (transition) {
    case 'COMPLETE_TRIAGE':
      if (!context.severityConfirmed) problems.push('Confirm how serious this is.');
      if (!context.investigatorId) problems.push('Choose who will investigate.');
      else if (context.investigatorCanEdit === false) problems.push('That person is not able to investigate incidents in this care home.');
      break;
    case 'SUBMIT_INVESTIGATION':
      if (blank(context.findings)) problems.push('Write up what the investigation found.');
      if (blank(context.rootCause)) problems.push('Describe the root cause.');
      break;
    case 'APPROVE_REVIEW':
    case 'RETURN_REVIEW':
    case 'CLOSE':
      if (context.actorId === context.investigatorId) problems.push('This must be decided by someone other than the investigator.');
      if (transition === 'RETURN_REVIEW' && blank(context.comments)) problems.push('Explain what needs more work.');
      if (transition === 'CLOSE') {
        if (blank(context.comments)) problems.push('Add a closing comment.');
        if (context.unsettledActionCount) problems.push(`${context.unsettledActionCount} corrective action${context.unsettledActionCount === 1 ? ' is' : 's are'} still open.`);
      }
      break;
    default:
      break;
  }
  return problems;
}
