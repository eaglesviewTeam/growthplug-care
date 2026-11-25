import { IsDateString, IsIn, IsObject, IsOptional, IsString, IsUUID, IsBooleanString, MaxLength } from 'class-validator';
import { ASSESSMENT_TYPES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const types = ASSESSMENT_TYPES as unknown as string[];
const levels = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export class RecordAssessmentDto {
  @IsUUID() residentId: string;
  @IsIn(types) type: string;
  /** An option index per question id. Not used for free-form assessments. */
  @IsObject() @IsOptional() answers?: Record<string, number>;
  /** Free-form assessments only: the assessor chooses the level. */
  @IsIn(levels) @IsOptional() riskLevel?: string;
  @IsString() @IsOptional() @MaxLength(4000) outcome?: string;
  @IsString() @IsOptional() @MaxLength(4000) notes?: string;
  @IsDateString() @IsOptional() assessedAt?: string;
}

export class ListAssessmentsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly residentId?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(types) @IsOptional() readonly type?: string;
  @IsIn(levels) @IsOptional() readonly riskLevel?: string;
  @IsBooleanString() @IsOptional() readonly overdue?: string;
}
