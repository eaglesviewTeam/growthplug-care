import {
  SAFEGUARDING_SENT_REFERRAL_STATUSES,
  SAFEGUARDING_STATUSES,
  SAFEGUARDING_TRANSITIONS,
  type PermissionKey,
  type SafeguardingReferralStatus,
  type SafeguardingStatus,
} from '@growthplug-care/shared-types';

export interface TransitionState {
  status: SafeguardingStatus;
  leadId: string | null;
  referralStatus: SafeguardingReferralStatus;
  outcome: string | null;
}

export interface TransitionRequest {
  target: SafeguardingStatus;
  comments?: string;
  outcome?: string;
}

const present = (value: string | null | undefined) => !!value?.trim();

/** Closing and reopening are decisions for people who may close; everything else is ordinary case work. */
export function transitionPermission(current: SafeguardingStatus, target: SafeguardingStatus): PermissionKey {
  return target === 'CLOSED' || current === 'CLOSED' ? 'safeguarding:close' : 'safeguarding:edit';
}

/** The reason a move is not allowed, or null when it is. */
export function checkTransition(state: TransitionState, request: TransitionRequest): string | null {
  if (!SAFEGUARDING_STATUSES.includes(request.target)) return 'That is not a step in the process.';
  if (!SAFEGUARDING_TRANSITIONS[state.status].includes(request.target)) return `A case that is ${label(state.status)} cannot move to ${label(request.target)}.`;
  if (state.status === 'RAISED' && !state.leadId) return 'Choose a safeguarding lead before the assessment starts.';
  if (state.status === 'CLOSED' && !present(request.comments)) return 'Say why the case is being reopened.';
  if (request.target === 'CLOSED') {
    if (!present(request.outcome ?? state.outcome)) return 'Record the outcome before closing the case.';
    if (!present(request.comments)) return 'Add closing comments before closing the case.';
    if (state.referralStatus === 'PENDING') return 'A referral is still pending. Record that it was made, or mark it as not required with a note, before closing.';
  }
  return null;
}

export function allowedTransitions(status: SafeguardingStatus): SafeguardingStatus[] {
  return SAFEGUARDING_TRANSITIONS[status];
}

export interface ReferralRequest {
  status: SafeguardingReferralStatus;
  agency?: string;
  referralDate?: string;
  notes?: string;
}

/** The reason a referral update is refused, or null. */
export function checkReferral(current: SafeguardingReferralStatus, request: ReferralRequest): string | null {
  const wasSent = SAFEGUARDING_SENT_REFERRAL_STATUSES.includes(current);
  const isSent = SAFEGUARDING_SENT_REFERRAL_STATUSES.includes(request.status);
  if (wasSent && !isSent) return 'A referral that has been made cannot be undone. Add the detail to the notes instead.';
  if (isSent && !present(request.agency)) return 'Say which agency the referral was made to.';
  if (isSent && !request.referralDate) return 'Say when the referral was made.';
  if (current === 'PENDING' && request.status === 'NOT_REQUIRED' && !present(request.notes)) return 'Explain why a referral is not required.';
  return null;
}

export interface EditableFields {
  riskAssessment?: unknown;
  investigationNotes?: unknown;
  followUpActions?: unknown;
  reviewDate?: unknown;
}

/** Which stage each part of the record belongs to, so people fill them in at the right time. */
export function checkEditableFields(status: SafeguardingStatus, fields: EditableFields): string | null {
  if (status === 'CLOSED') return 'This case is closed. Reopen it to make changes.';
  const given = (value: unknown) => value !== undefined;
  if (given(fields.riskAssessment) && status === 'RAISED') return 'The risk assessment is completed once the assessment starts.';
  if (given(fields.investigationNotes) && !['INVESTIGATION', 'FOLLOW_UP'].includes(status)) return 'Investigation notes are recorded once the investigation starts.';
  if ((given(fields.followUpActions) || given(fields.reviewDate)) && !['INVESTIGATION', 'FOLLOW_UP'].includes(status)) return 'Follow-up actions and the review date are set during the investigation or follow-up.';
  return null;
}

function label(status: SafeguardingStatus): string {
  return status === 'FOLLOW_UP' ? 'in follow-up' : status.toLowerCase();
}
