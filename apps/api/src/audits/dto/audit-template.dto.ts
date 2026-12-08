import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { AUDIT_ANSWER_TYPES, AUDIT_TEMPLATE_STATUSES, AUDIT_TEMPLATE_TYPES, AUDIT_TYPES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { MAX_QUESTIONS_PER_TEMPLATE } from '../constants/audit.constants';

export class ChoiceOptionDto {
  @IsString() @MinLength(1) @MaxLength(120) label: string;
  @IsInt() @Min(0) @Max(100) score: number;
}

export class TemplateQuestionDto {
  @IsString() @MinLength(3) @MaxLength(500) text: string;
  @IsString() @IsOptional() @MaxLength(1000) guidance?: string;
  @IsIn(AUDIT_ANSWER_TYPES as unknown as string[]) answerType: string;
  @IsBoolean() @IsOptional() required?: boolean;
  @IsInt() @Min(0) @Max(100) @IsOptional() weight?: number;
  @IsBoolean() @IsOptional() isCritical?: boolean;
  @IsBoolean() @IsOptional() evidenceRequired?: boolean;
  @IsBoolean() @IsOptional() commentRequiredOnFail?: boolean;
  @IsBoolean() @IsOptional() triggersFinding?: boolean;
  @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => ChoiceOptionDto) @IsOptional() options?: ChoiceOptionDto[];
  /** Show this question only when the question at this position (1 = first in the template) was answered with `visibleWhenValue`. */
  @IsInt() @Min(1) @Max(MAX_QUESTIONS_PER_TEMPLATE) @IsOptional() visibleWhenPosition?: number;
  @IsString() @MaxLength(120) @IsOptional() visibleWhenValue?: string;
}

export class TemplateSectionDto {
  @IsString() @MinLength(2) @MaxLength(160) title: string;
  @IsArray() @ArrayMaxSize(MAX_QUESTIONS_PER_TEMPLATE) @ValidateNested({ each: true }) @Type(() => TemplateQuestionDto) questions: TemplateQuestionDto[];
}

export class SaveTemplateDto {
  @IsString() @MinLength(3) @MaxLength(160) name: string;
  @IsString() @IsOptional() @MaxLength(1000) description?: string;
  @IsString() @IsOptional() @MaxLength(80) category?: string;
  @IsString() @IsOptional() @MaxLength(80) serviceType?: string;
  @IsInt() @Min(0) @Max(100) passMark: number;
  @IsIn(AUDIT_TEMPLATE_TYPES as unknown as string[]) @IsOptional() auditType?: string;
  @IsDateString() @IsOptional() effectiveDate?: string;
  @IsDateString() @IsOptional() reviewDate?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => TemplateSectionDto) sections: TemplateSectionDto[];
}

export class ListTemplatesDto extends PaginationOptionsDto {
  @IsString() @IsOptional() readonly category?: string;
  /** Templates usable for this kind of audit: its own type plus those meant for either. */
  @IsIn(AUDIT_TYPES as unknown as string[]) @IsOptional() readonly auditType?: string;
}

export const TEMPLATE_STATUS_VALUES: string[] = [...AUDIT_TEMPLATE_STATUSES];
