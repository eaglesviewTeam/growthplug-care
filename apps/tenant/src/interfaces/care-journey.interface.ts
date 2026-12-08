import type { CareFormAnswers, CareFormDefinition, CareJourney } from '@growthplug-care/shared-types';

export interface FormFieldsProps {
  definition: CareFormDefinition;
  answers: CareFormAnswers;
  onChange: (answers: CareFormAnswers) => void;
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
