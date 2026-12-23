import { ACKNOWLEDGEMENT_STATUSES, DOCUMENT_CONFIDENTIALITIES, DOCUMENT_CONFIDENTIALITY_LABELS, DOCUMENT_KINDS, DOCUMENT_KIND_LABELS, DOCUMENT_STATUSES } from '@growthplug-care/shared-types';
import type { DocumentDecisionMode, NewDocumentForm, NewVersionForm } from '../interfaces/document.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

/** Words as well as colour, so the state is clear without seeing the colour. */
export const DOCUMENT_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'n', label: 'Draft' },
  SUBMITTED: { tone: 'b', label: 'Waiting for approval' },
  APPROVED: { tone: 'b', label: 'Approved, not yet published' },
  PUBLISHED: { tone: 'g', label: 'Published' },
  REVIEW_DUE: { tone: 'a', label: 'Review due' },
  SUPERSEDED: { tone: 'n', label: 'Replaced by a newer version' },
  ARCHIVED: { tone: 'n', label: 'Archived' },
};

export const DATE_STATE_TONES: Record<string, { tone: Tone; label: string }> = {
  NONE: { tone: 'n', label: 'Not set' },
  OK: { tone: 'g', label: 'In date' },
  SOON: { tone: 'a', label: 'Due soon' },
  PAST: { tone: 'r', label: 'Past due' },
};

export const ACKNOWLEDGEMENT_TONES: Record<string, { tone: Tone; label: string }> = {
  PENDING: { tone: 'a', label: 'To read' },
  ACKNOWLEDGED: { tone: 'g', label: 'Done' },
  SUPERSEDED: { tone: 'n', label: 'Replaced' },
  WAIVED: { tone: 'n', label: 'Not needed' },
};

export const DOCUMENT_STATUS_OPTIONS = DOCUMENT_STATUSES.map((value) => ({ value, label: DOCUMENT_STATUS_TONES[value].label }));
export const DOCUMENT_KIND_OPTIONS = DOCUMENT_KINDS.map((value) => ({ value, label: DOCUMENT_KIND_LABELS[value] }));
export const CONFIDENTIALITY_OPTIONS = DOCUMENT_CONFIDENTIALITIES.map((value) => ({ value, label: DOCUMENT_CONFIDENTIALITY_LABELS[value] }));
export const CONFIDENTIALITY_SHORT_LABELS: Record<string, string> = { GENERAL: 'General', RESTRICTED: 'Restricted', CONFIDENTIAL: 'Confidential' };
export const ACKNOWLEDGEMENT_STATUS_OPTIONS = ACKNOWLEDGEMENT_STATUSES.filter((value) => value === 'PENDING' || value === 'ACKNOWLEDGED').map((value) => ({ value, label: ACKNOWLEDGEMENT_TONES[value].label }));

/** The saved views at the top of the library. */
export const DOCUMENT_VIEW_OPTIONS = [
  { value: '', label: 'All documents I can see' },
  { value: 'mine', label: 'Documents I own' },
  { value: 'pendingApproval', label: 'Waiting for approval' },
  { value: 'reviewDue', label: 'Review due' },
  { value: 'expiring', label: 'Expired or expiring soon' },
] as const;

export const ACCEPTED_DOCUMENT_TYPES = '.pdf,.doc,.docx,.xls,.xlsx,.txt,.jpg,.jpeg,.png';

export const EMPTY_DOCUMENT_FORM: NewDocumentForm = {
  title: '',
  description: '',
  kind: 'POLICY',
  categoryId: '',
  careHomeId: '',
  ownerId: '',
  confidentiality: 'GENERAL',
  reviewFrequencyMonths: '12',
  requiresAcknowledgement: false,
  mustReadToEnd: false,
  acknowledgementDueDays: '14',
  allStaff: false,
  jobTitles: '',
  departmentIds: [],
  roleKeys: [],
  versionLabel: '',
  changeSummary: '',
  effectiveDate: '',
  reviewDate: '',
  expiryDate: '',
};

export const EMPTY_VERSION_FORM: NewVersionForm = { majorChange: false, versionLabel: '', changeSummary: '', effectiveDate: '', reviewDate: '', expiryDate: '' };

export interface DecisionCopy {
  title: string;
  label: string;
  button: string;
  required: boolean;
  danger: boolean;
  done: string;
}

export const DECISION_COPY: Record<DocumentDecisionMode, DecisionCopy> = {
  approve: { title: 'Approve this version', label: 'Comment (optional)', button: 'Approve', required: false, danger: false, done: 'Version approved.' },
  reject: { title: 'Send this version back', label: 'What needs to change?', button: 'Send back', required: true, danger: true, done: 'Sent back to the author.' },
  archive: { title: 'Archive this document', label: 'Why is it being archived?', button: 'Archive', required: true, danger: true, done: 'Document archived.' },
};

/** A quiz answered in less than this many seconds a question is flagged to the manager as very quick. */
export const VERY_FAST_SECONDS_PER_QUESTION = 5;
