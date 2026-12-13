export type TrainingTab = 'courses' | 'sync';

/** The pages under Training: the course list, and the link with BudLearn. */
export const TRAINING_TABS: { value: TrainingTab; label: string }[] = [
  { value: 'courses', label: 'Courses' },
  { value: 'sync', label: 'BudLearn sync' },
];
