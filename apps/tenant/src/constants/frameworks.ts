import type { FrameworkBulkColumn } from '../interfaces/framework.interface';

/** Separates several values in one cell of the bulk upload sheet. */
export const FRAMEWORK_BULK_LIST_SEPARATOR = '|';

export const FRAMEWORK_BULK_COLUMNS: FrameworkBulkColumn[] = [
  { key: 'reference', header: 'Reference', required: true, hint: 'Such as S1 or KLOE-S1. A row with a reference that already exists updates that item.' },
  { key: 'heading', header: 'Wording', required: true, hint: 'The statement or question itself.' },
  { key: 'domains', header: 'Key questions', required: true, hint: 'One or more of Safe, Effective, Caring, Responsive, Well-led, separated by |.' },
  { key: 'description', header: 'Description', required: false, hint: 'Optional.' },
  { key: 'questions', header: 'Assessment questions', required: false, hint: 'Separated by |.' },
  { key: 'expectedOutcomes', header: 'Expected outcomes', required: false, hint: 'Separated by |.' },
  { key: 'evidenceRequirements', header: 'Evidence required', required: false, hint: 'Separated by |.' },
  { key: 'breachIndicators', header: 'Breach indicators', required: false, hint: 'Separated by commas.' },
];

export const FRAMEWORK_ITEM_KIND_OPTIONS = [
  { value: 'STATEMENT', label: 'Statements, such as CQC quality statements' },
  { value: 'KLOE', label: 'Questions, such as CQC key lines of enquiry' },
];

export const FRAMEWORK_STATUS_CHOICES = [{ value: 'DRAFT', label: 'Draft' }, { value: 'PUBLISHED', label: 'Published' }];

export const FRAMEWORK_PAGE_COPY = {
  title: 'Frameworks',
  subtitle: 'The standards your inspections are assessed against. Inspections copy the published items when they start, so changes here never alter one already done.',
  platformNote: 'Provided by GrowthPlug Care. It cannot be deleted, but you can edit or archive its items and reset it to the GrowthPlug Care template at any time.',
  usedNote: 'This framework has been used in an inspection, so it can be archived but not deleted.',
  archivedNote: 'This framework is archived. It cannot be chosen for new inspections.',
  reorderHint: 'Drag the handle, or use the arrows, to change the order inspections show the items in.',
} as const;

export const FRAMEWORK_DEFAULT_ITEM_POINTS = { yesPoints: 1, noPoints: 0, evidencePoints: 0 } as const;

export type FrameworkItemStatusFilter = 'ALL' | 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
export const FRAMEWORK_ITEM_STATUS_FILTERS: Array<{ value: FrameworkItemStatusFilter; label: string }> = [
  { value: 'ALL', label: 'All' }, { value: 'PUBLISHED', label: 'Published' }, { value: 'DRAFT', label: 'Draft' }, { value: 'ARCHIVED', label: 'Archived' },
];
