import { BadRequestException } from '@nestjs/common';
import { FIXED_ANSWER_OPTIONS, RATING_SCALE_MAX, SIGNATURE_MAX_LENGTH, SIGNATURE_PREFIX, type AuditChoiceOption } from '@growthplug-care/shared-types';
import { parseMultiple } from './audit-scoring.helper';

interface ValidatableQuestion {
  text: string;
  answerType: string;
  options: unknown;
}

/** Rejects a value that cannot be an answer to this question, so scores are never computed from junk. */
export function assertValidAnswer(question: ValidatableQuestion, value: string | undefined): void {
  if (value === undefined || value === '') return;
  const fail = (message: string) => {
    throw new BadRequestException(`“${question.text}”: ${message}`);
  };
  const fixed = FIXED_ANSWER_OPTIONS[question.answerType as keyof typeof FIXED_ANSWER_OPTIONS];
  if (fixed && !fixed.some((option) => option.value === value)) fail('that is not one of the available answers.');
  const labels = ((question.options as AuditChoiceOption[] | null) ?? []).map((option) => option.label);
  if (question.answerType === 'SINGLE_CHOICE' && !labels.includes(value)) fail('that is not one of the available choices.');
  if (question.answerType === 'MULTIPLE_CHOICE' && !parseMultiple(value).every((label) => labels.includes(label))) fail('one of the choices is not available.');
  if (question.answerType === 'NUMBER' && !Number.isFinite(Number(value))) fail('enter a number.');
  if (question.answerType === 'RATING_SCALE' && !(Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= RATING_SCALE_MAX)) fail(`choose a rating from 1 to ${RATING_SCALE_MAX}.`);
  if (question.answerType === 'SIGNATURE' && (!value.startsWith(SIGNATURE_PREFIX) || value.length > SIGNATURE_MAX_LENGTH || !/^[A-Za-z0-9+/=]+$/.test(value.slice(SIGNATURE_PREFIX.length)))) fail('the signature is not valid. Sign again.');
  if (question.answerType === 'DATE' && Number.isNaN(new Date(value).getTime())) fail('enter a valid date.');
}

/** True when the answer carries something: a value, or files for a file question. */
export function hasAnswer(question: { answerType: string }, answer: { value: string | null; evidenceIds: string[] } | undefined): boolean {
  if (!answer) return false;
  if (question.answerType === 'FILE') return answer.evidenceIds.length > 0;
  return !!answer.value && answer.value !== '[]';
}
