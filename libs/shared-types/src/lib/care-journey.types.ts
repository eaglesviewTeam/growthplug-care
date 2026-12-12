import type { CareFormAnswers, CareFormApplicability, CareFormDefinition, CareFormStage } from './care-form.types';
import type { CareResidentRef } from './care.types';

export const CARE_RESPONSE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'SUPERSEDED'] as const;
export type CareResponseStatus = (typeof CARE_RESPONSE_STATUSES)[number];
export const CARE_RESPONSE_STATUS_LABELS: Record<CareResponseStatus, string> = {
  PENDING: 'Waiting for approval',
  APPROVED: 'Approved',
  REJECTED: 'Sent back',
  SUPERSEDED: 'Replaced',
};

export const CARE_JOURNEY_STEP_STATES = ['DONE', 'WAITING', 'IN_PROGRESS', 'NOT_STARTED', 'NOT_NEEDED'] as const;
export type CareJourneyStepState = (typeof CARE_JOURNEY_STEP_STATES)[number];
export const CARE_JOURNEY_STEP_STATE_LABELS: Record<CareJourneyStepState, string> = {
  DONE: 'Complete',
  WAITING: 'Waiting for approval',
  IN_PROGRESS: 'In progress',
  NOT_STARTED: 'Not started',
  NOT_NEEDED: 'Nothing needed',
};

export type CareJourneyStepKey = CareFormStage | 'CARE_PLAN' | 'DAILY_CARE';

export interface CareJourneyStep {
  key: CareJourneyStepKey;
  label: string;
  state: CareJourneyStepState;
  detail: string;
}

export interface CareResponseRef {
  id: string;
  status: CareResponseStatus;
  submittedAt: string;
  submittedById: string | null;
  submittedByName: string;
}

export interface ResidentFormState {
  key: string;
  name: string;
  categoryName: string;
  stage: CareFormStage;
  /** Every stage of the journey the form belongs to. */
  stages: CareFormStage[];
  applicability: CareFormApplicability;
  applies: boolean;
  approved: CareResponseRef | null;
  latest: CareResponseRef | null;
}

export interface DiagnosisView {
  id: string;
  condition: string;
  diagnosedOn: string | null;
  notes: string | null;
  isActive: boolean;
}

export interface MedicationView {
  id: string;
  name: string;
  dose: string | null;
  route: string | null;
  frequency: string | null;
  reason: string | null;
  prescriber: string | null;
  startDate: string | null;
  stoppedAt: string | null;
  stopReason: string | null;
}

export interface CareJourney {
  resident: CareResidentRef;
  steps: CareJourneyStep[];
  forms: ResidentFormState[];
  diagnoses: DiagnosisView[];
  medications: MedicationView[];
  permissions: { canRecord: boolean; canManage: boolean; canApprove: boolean };
}

/** What is needed to fill in one form for one resident. */
export interface ResidentFormSheet {
  key: string;
  name: string;
  version: number;
  definition: CareFormDefinition;
  /** The newest answers, to start from. */
  answers: CareFormAnswers;
  latest: CareResponseRef | null;
}

export interface CareResponseDetail extends CareResponseRef {
  resident: CareResidentRef;
  formName: string;
  formVersion: number;
  definition: CareFormDefinition;
  answers: CareFormAnswers;
  /** The approved answers this would replace. */
  previousAnswers: CareFormAnswers | null;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  canDecide: boolean;
}

/** A medicine on the home's list, with who it is for. This lists what is prescribed; it does not record doses given. */
export interface MedicationRegisterRow extends MedicationView {
  residentId: string;
  residentName: string;
  careHomeId: string;
  careHomeName: string | null;
}
