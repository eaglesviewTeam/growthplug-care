import type { AssessmentType, CarePlanDetail, CareReviewOutcome, ObservationType } from '@growthplug-care/shared-types';

export type CarePlanDialogMode = 'approve' | 'review' | 'archive';

export interface CarePlanDialogProps {
  plan: CarePlanDetail;
  mode: CarePlanDialogMode;
  onClose: () => void;
  onDone: () => void;
}

export interface CarePlanForm {
  residentId: string;
  domain: string;
  title: string;
  summary: string;
  goals: string;
  interventions: string;
  risks: string;
  preferences: string;
}

export interface ReviewForm {
  outcome: CareReviewOutcome;
  notes: string;
  residentInvolved: boolean;
  familyInvolved: boolean;
  nextReviewAt: string;
}

/** The fields shown in quick entry for each kind of observation. */
export interface ObservationFieldSet {
  type: ObservationType;
  /** Set for one of the home's own kinds of reading. */
  categoryId?: string;
  unit?: string;
  label: string;
  hint?: string;
  primary?: { label: string; step?: string; min?: number; max?: number };
  secondary?: { label: string; step?: string; min?: number; max?: number };
  /** True when the entry is a choice of words rather than a number. */
  choices?: readonly string[];
  /** True when the entry needs written text. */
  text?: boolean;
}

export interface ObservationDraft {
  primary: string;
  secondary: string;
  text: string;
  note: string;
}

export interface AssessmentChoice {
  type: AssessmentType;
  label: string;
}

export interface ChartPoint {
  at: string;
  value: number;
  secondary: number | null;
  flagged: boolean;
}
