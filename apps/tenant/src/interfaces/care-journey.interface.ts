import type { CareFormAnswers, CareFormDefinition, CareJourney } from '@growthplug-care/shared-types';
import type { StagedEvidence } from './evidence-capture.interface';

export interface FormFieldsProps {
  definition: CareFormDefinition;
  answers: CareFormAnswers;
  onChange: (answers: CareFormAnswers) => void;
  /** Files chosen for upload questions, by question id. They are sent once the form is saved. */
  evidence?: Record<string, StagedEvidence[]>;
  onEvidenceChange?: (questionId: string, items: StagedEvidence[]) => void;
}

export interface FillFormPanelProps {
  residentId: string;
  residentName: string;
  formKey: string;
  onClose: () => void;
  onSaved: () => void;
}

export interface AnswerListProps {
  definition: CareFormDefinition;
  answers: CareFormAnswers;
  previous?: CareFormAnswers | null;
}

export interface MedicalCardsProps {
  journey: CareJourney;
  onChange: (journey: CareJourney) => void;
}
