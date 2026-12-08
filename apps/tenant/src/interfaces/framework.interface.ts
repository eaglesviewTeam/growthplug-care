import type React from 'react';
import type { AssessmentFrameworkView, FrameworkBulkRow, FrameworkQuestion, KloeView, QualityStatementView, RegulationView } from '@growthplug-care/shared-types';

/** What a sheet of framework items gave, before it is sent. */
export interface ParsedBulkUpload {
  rows: FrameworkBulkRow[];
  /** Problems found before sending, by spreadsheet row number (the header is row 1). */
  problems: Array<{ row: number; reason: string }>;
}

/** One column of the bulk upload sheet. */
export interface FrameworkBulkColumn {
  key: keyof FrameworkBulkRow;
  header: string;
  required: boolean;
  hint: string;
}

/** A question while it is being edited; `key` keeps the row steady while it is dragged. */
export interface EditableQuestion extends FrameworkQuestion {
  key: string;
}

/** A line of text while it is being edited. */
export interface EditableLine {
  key: string;
  text: string;
}

/** What the drag to reorder hook gives each row. */
export interface DragRowProps {
  draggable: boolean;
  onDragStart: (event: React.DragEvent) => void;
  onDragOver: (event: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (event: React.DragEvent) => void;
  onDragEnd: () => void;
  className: string;
}

export interface LineListEditorProps {
  label: string;
  hint?: string;
  lines: EditableLine[];
  onChange: (lines: EditableLine[]) => void;
  addLabel: string;
  placeholder?: string;
}

export interface QuestionListEditorProps {
  questions: EditableQuestion[];
  onChange: (questions: EditableQuestion[]) => void;
  /** The item's evidence lines, so a question can say which one answers it. */
  evidenceChoices: string[];
}

export interface TagInputProps {
  label: string;
  hint?: string;
  tags: string[];
  onChange: (tags: string[]) => void;
}

export type FrameworkItem = QualityStatementView | KloeView;

export interface FrameworkItemDialogProps {
  open: boolean;
  framework: AssessmentFrameworkView;
  /** The item being edited; empty to add a new one. */
  existing: FrameworkItem | null;
  regulations: RegulationView[];
  onClose: () => void;
  /** Called with the refreshed list of the framework's items. */
  onSaved: (list: FrameworkItem[]) => void;
}

export interface FrameworkBulkUploadDialogProps {
  open: boolean;
  framework: AssessmentFrameworkView;
  onClose: () => void;
  onDone: () => void;
}

export interface FrameworkDetailsDialogProps {
  open: boolean;
  /** The framework being renamed; empty to add a new one. */
  framework: AssessmentFrameworkView | null;
  onClose: () => void;
  onSaved: (frameworks: AssessmentFrameworkView[], selectId?: string) => void;
}

/** The item dialog's fields while they are being edited. */
export interface FrameworkItemForm {
  domains: string[];
  reference: string;
  heading: string;
  description: string;
  questions: EditableQuestion[];
  expectedOutcomes: EditableLine[];
  evidenceRequirements: EditableLine[];
  breachIndicators: string[];
  regulationIds: string[];
  status: string;
}

export interface FrameworkItemListProps {
  items: FrameworkItem[];
  itemLabel: string;
  canConfigure: boolean;
  /** Reordering is only offered when every item is showing. */
  canReorder: boolean;
  onReorder: (items: FrameworkItem[]) => void;
  onEdit: (item: FrameworkItem) => void;
  onStatus: (item: FrameworkItem, status: 'PUBLISHED' | 'ARCHIVED') => void;
}

/** A change to a whole framework that needs confirming first. */
export interface FrameworkConfirmation {
  kind: 'DELETE' | 'ARCHIVE' | 'RESTORE' | 'RESET';
  title: string;
  message: string;
  confirmLabel: string;
  danger: boolean;
}
