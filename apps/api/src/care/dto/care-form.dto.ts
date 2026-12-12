import { ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { CARE_FORM_APPLICABILITIES, CARE_FORM_APPROVER_TYPES, CARE_FORM_STAGES, type CareFormDefinition } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const stages = CARE_FORM_STAGES as unknown as string[];
const approverTypes = CARE_FORM_APPROVER_TYPES as unknown as string[];
const applicabilities = CARE_FORM_APPLICABILITIES as unknown as string[];

export class ListCareFormsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly categoryId?: string;
  @IsIn(stages) @IsOptional() readonly stage?: string;
}

export class CareFormScopeDto {
  @IsUUID() @IsOptional() careHomeId?: string;
}

export class CreateCareFormCategoryDto extends CareFormScopeDto {
  @IsString() @MinLength(2) @MaxLength(80) name: string;
}

export class UpdateCareFormCategoryDto {
  @IsString() @MinLength(2) @MaxLength(80) @IsOptional() name?: string;
  @IsInt() @Min(0) @Max(1000) @IsOptional() sortOrder?: number;
}

export class CreateCareFormDto extends CareFormScopeDto {
  @IsUUID() categoryId: string;
  @IsString() @MinLength(3) @MaxLength(120) name: string;
  @IsString() @IsOptional() @MaxLength(1000) description?: string;
  /** Every part of the care journey the form belongs to. */
  @IsArray() @ArrayMinSize(1) @IsIn(stages, { each: true }) stages: string[];
  @IsIn(applicabilities) applicability: string;
  @IsBoolean() @IsOptional() approvalRequired?: boolean;
  @IsIn(approverTypes) @IsOptional() approverType?: string;
  @IsUUID() @IsOptional() approverId?: string;
}

export class UpdateCareFormDto {
  @IsUUID() @IsOptional() categoryId?: string;
  @IsString() @MinLength(3) @MaxLength(120) @IsOptional() name?: string;
  @IsString() @IsOptional() @MaxLength(1000) description?: string;
  @IsArray() @ArrayMinSize(1) @IsIn(stages, { each: true }) @IsOptional() stages?: string[];
  @IsIn(applicabilities) @IsOptional() applicability?: string;
  @IsBoolean() @IsOptional() approvalRequired?: boolean;
  @IsIn(approverTypes) @IsOptional() approverType?: string;
  @IsUUID() @IsOptional() approverId?: string;
  @IsObject() @IsOptional() definition?: CareFormDefinition;
}

export class CustomiseCareFormDto {
  @IsUUID() careHomeId: string;
}
