import { CQC_DOMAINS, type CqcDomain, type CqcRating } from '@growthplug-care/shared-types';
import type { StatusBadgeProps } from '@growthplug-care/shared-ui';

export const CQC_DOMAIN_LABELS: Record<CqcDomain, string> = {
  SAFE: 'Safe',
  EFFECTIVE: 'Effective',
  CARING: 'Caring',
  RESPONSIVE: 'Responsive',
  WELL_LED: 'Well-led',
};

/** The five CQC key questions, in the order CQC reports them. */
export const CQC_KEY_QUESTIONS = CQC_DOMAINS.map((key) => ({ key, label: CQC_DOMAIN_LABELS[key] }));

export const CQC_DOMAIN_OPTIONS = CQC_KEY_QUESTIONS.map((question) => ({ value: question.key, label: question.label }));

export const CQC_RATING_TONES: Record<CqcRating, { tone: StatusBadgeProps['tone']; label: string }> = {
  OUTSTANDING: { tone: 'g', label: 'Outstanding' },
  GOOD: { tone: 'b', label: 'Good' },
  REQUIRES_IMPROVEMENT: { tone: 'a', label: 'Requires improvement' },
  INADEQUATE: { tone: 'r', label: 'Inadequate' },
};

export const CQC_RATING_OPTIONS = (Object.keys(CQC_RATING_TONES) as CqcRating[]).map((value) => ({ value, label: CQC_RATING_TONES[value].label }));

export const ASSESSMENT_MODE_OPTIONS = [
  { value: 'STATEMENTS', label: 'Quality Statements' },
  { value: 'KLOES', label: 'KLOEs' },
  { value: 'BOTH', label: 'Both' },
  { value: 'NONE', label: 'Not applicable' },
];
