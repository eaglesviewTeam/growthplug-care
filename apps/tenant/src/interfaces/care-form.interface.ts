import type { CareFormCategoryView, CareFormSection, CareQuestion } from '@growthplug-care/shared-types';

/** The settings shared by creating and editing a form: where it sits in the care journey and who approves it. */
export interface FormSettingsValue {
  stages: string[];
  approvalRequired: boolean;
  approverType: string;
  approverId: string;
}

export interface FormSettingsFieldsProps {
  value: FormSettingsValue;
  onChange: (value: FormSettingsValue) => void;
  disabled?: boolean;
}

export interface NewFormPanelProps {
  careHomeId: string;
  categories: CareFormCategoryView[];
  onClose: () => void;
}

export interface CategoryPanelProps {
  careHomeId: string;
  categories: CareFormCategoryView[];
  onChange: (categories: CareFormCategoryView[]) => void;
  onClose: () => void;
}

export interface SectionEditorProps {
  section: CareFormSection;
  /** Questions in earlier sections, which a question here may depend on. */
  earlier: CareQuestion[];
  index: number;
  count: number;
  disabled: boolean;
  onChange: (section: CareFormSection) => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
}

export interface QuestionEditorProps {
  question: CareQuestion;
  earlier: CareQuestion[];
  index: number;
  count: number;
  disabled: boolean;
  onChange: (question: CareQuestion) => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
}

export interface AssignFormPanelProps {
  audience: 'RESIDENT' | 'STAFF';
  /** Set when changing an assignment that already exists. */
  assignment?: import('@growthplug-care/shared-types').CareFormAssignmentView;
  careHomeId: string;
  onClose: () => void;
  onSaved: () => void;
}
