import { ArrayMaxSize, IsArray, IsInt, Max, Min } from 'class-validator';
import { POLICY_QUIZ_OPTION_COUNT, POLICY_QUIZ_QUESTION_COUNT } from '@growthplug-care/shared-types';

export class SubmitPolicyQuizDto {
  /** The index of the option chosen for each question, in order. */
  @IsArray() @ArrayMaxSize(POLICY_QUIZ_QUESTION_COUNT) @IsInt({ each: true }) @Min(0, { each: true }) @Max(POLICY_QUIZ_OPTION_COUNT - 1, { each: true }) answers: number[];
}
