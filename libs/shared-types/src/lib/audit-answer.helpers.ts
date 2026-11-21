import { FIXED_ANSWER_OPTIONS, RATING_SCALE_LABELS, RATING_SCALE_MAX, type AuditAnswerType } from './audit.types';
import { parseAnswerList } from './audit-visibility.helpers';

/** An answer in plain words, the same on screen and in the exported report. */
export function describeAnswer(answerType: AuditAnswerType, value: string | null | undefined): string {
  if (!value) return 'No answer';
  const fixed = FIXED_ANSWER_OPTIONS[answerType]?.find((option) => option.value === value);
  if (fixed) return fixed.label;
  if (answerType === 'RATING_SCALE') return `${value} of ${RATING_SCALE_MAX} (${RATING_SCALE_LABELS[Number(value)] ?? ''})`.replace(' ()', '');
  if (answerType === 'MULTIPLE_CHOICE') return parseAnswerList(value).join(', ') || 'No answer';
  if (answerType === 'SIGNATURE') return 'Signed';
  if (answerType === 'DATE') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  return value;
}
