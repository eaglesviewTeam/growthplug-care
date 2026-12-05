import type { CareFormCategoryView, CareFormSection, CareQuestion } from '@growthplug-care/shared-types';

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
