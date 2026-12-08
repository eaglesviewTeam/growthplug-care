import type { LessonShareScope, LessonSourceGroup, LessonStatus } from '@growthplug-care/shared-types';
import type { StatusBadgeProps } from '@growthplug-care/shared-ui';

export const LESSON_SOURCE_LABELS: Record<LessonSourceGroup, string> = { INSPECTION: 'Inspection', AUDIT: 'Audit', FEEDBACK: 'Feedback', OTHER: 'Other' };
export const LESSON_SOURCE_OPTIONS = (Object.keys(LESSON_SOURCE_LABELS) as LessonSourceGroup[]).map((value) => ({ value, label: LESSON_SOURCE_LABELS[value] }));
export const LESSON_SCOPE_LABELS: Record<LessonShareScope, string> = { HOME: 'This home only', ALL_HOMES: 'Every home' };
export const LESSON_SCOPE_OPTIONS = (Object.keys(LESSON_SCOPE_LABELS) as LessonShareScope[]).map((value) => ({ value, label: LESSON_SCOPE_LABELS[value] }));
export const LESSON_STATUS_TONES: Record<LessonStatus, { tone: StatusBadgeProps['tone']; label: string }> = { DRAFT: { tone: 'b', label: 'Draft' }, SHARED: { tone: 'g', label: 'Shared' } };
export const LESSON_STATUS_OPTIONS = (Object.keys(LESSON_STATUS_TONES) as LessonStatus[]).map((value) => ({ value, label: LESSON_STATUS_TONES[value].label }));

export const LESSON_PAGE_COPY = {
  title: 'Lessons learned',
  subtitle: 'What went wrong or well, what was learned and what will change. Write one from any action, or on its own, then share it with one home or every home.',
  emptyTitle: 'No lessons learned yet',
  emptyHint: 'Add one with the button above, or use “+ Lesson learned” on any action in the Action Center.',
} as const;
