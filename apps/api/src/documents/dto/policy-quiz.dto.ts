import { ArrayMaxSize, IsArray } from 'class-validator';
import { POLICY_QUIZ_MAX_QUESTIONS } from '@growthplug-care/shared-types';

export class SubmitPolicyQuizDto {
  /**
   * The answer to each question, in order: an option index, a list of option indexes (choose all that apply), typed
   * words, or null. The shape of each is checked when the quiz is marked.
   */
  @IsArray() @ArrayMaxSize(POLICY_QUIZ_MAX_QUESTIONS) answers: unknown[];
}
