import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { POLICY_QUIZ_MAX_QUESTIONS, POLICY_QUIZ_PROMPT_MAX_LENGTH, POLICY_QUIZ_PROMPT_MIN_LENGTH, POLICY_QUIZ_SETTINGS_MIN_PASS_PERCENT, POLICY_QUIZ_SETTINGS_MIN_QUESTIONS } from '@growthplug-care/shared-types';

export class UpdatePolicyQuizSettingsDto {
  /** Null follows the length of each policy. */
  @ValidateIf((_, value) => value !== null)
  @Type(() => Number) @IsInt() @Min(POLICY_QUIZ_SETTINGS_MIN_QUESTIONS) @Max(POLICY_QUIZ_MAX_QUESTIONS)
  questionCount: number | null;

  @Type(() => Number) @IsInt() @Min(POLICY_QUIZ_SETTINGS_MIN_PASS_PERCENT) @Max(100) passPercent: number;

  /** Null uses GrowthPlug's own instructions. */
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString() @MinLength(POLICY_QUIZ_PROMPT_MIN_LENGTH) @MaxLength(POLICY_QUIZ_PROMPT_MAX_LENGTH)
  @IsOptional()
  prompt?: string | null;
}
