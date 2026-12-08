import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBooleanString,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { APPLICABILITY_LEVELS, COMPLIANCE_FREQUENCIES, CQC_DOMAIN_VALUES, CQC_RATING_VALUES, COMPLIANCE_SOURCES, COMPLIANCE_STATUSES, RISK_LEVELS } from '../constants/enums.constant';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { REVIEW_OUTCOME_STATUSES } from '../constants/compliance.constants';

export class CategoryDto {
  @IsString() @MinLength(2) @MaxLength(100) name: string;
}

export class UpdateCategoryDto {
  @IsString() @IsOptional() @MinLength(2) @MaxLength(100) name?: string;
  @IsOptional() isActive?: boolean;
}

export class RequirementDetailsDto {
  @IsString() @IsOptional() @MaxLength(80) requirementReference?: string;
  @IsString() @IsOptional() @MaxLength(2000) description?: string;
  @IsIn(COMPLIANCE_SOURCES) @IsOptional() source?: string;
  @IsString() @IsOptional() @MaxLength(160) sourceReference?: string;
  @IsUUID() @IsOptional() responsibleDepartmentId?: string;
  @IsIn(COMPLIANCE_FREQUENCIES) @IsOptional() frequency?: string;
  @IsString() @IsOptional() @MaxLength(1000) evidenceRequired?: string;
  @IsIn(RISK_LEVELS) @IsOptional() riskLevel?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
  /** Optional links into the assessment framework and regulations. Send an empty list to clear. */
  @IsArray() @ArrayMaxSize(50) @ArrayUnique() @IsUUID(undefined, { each: true }) @IsOptional() qualityStatementIds?: string[];
  @IsArray() @ArrayMaxSize(50) @ArrayUnique() @IsUUID(undefined, { each: true }) @IsOptional() kloeIds?: string[];
  @IsArray() @ArrayMaxSize(50) @ArrayUnique() @IsUUID(undefined, { each: true }) @IsOptional() regulationIds?: string[];
}

export class CreateRequirementDto extends RequirementDetailsDto {
  /** Optional: only requirements that support CQC need mapping. One requirement may contribute to several domains. */
  @IsArray() @ArrayUnique() @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() cqcDomains?: string[];
  @IsString() @MinLength(3) @MaxLength(200) title: string;
  @IsUUID() categoryId: string;
  @IsDateString() effectiveDate: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsIn(APPLICABILITY_LEVELS) applicability: string;

  /** Homes the requirement applies to, for CARE_HOME and DEPARTMENT applicability. */
  @IsArray() @ArrayMaxSize(200) @IsUUID(undefined, { each: true }) @IsOptional() careHomeIds?: string[];
  /** Regions the requirement applies to, for REGION applicability. */
  @IsArray() @ArrayMaxSize(50) @IsUUID(undefined, { each: true }) @IsOptional() regionIds?: string[];
}

export class UpdateRequirementDto extends RequirementDetailsDto {
  /** Send an empty list to remove the mapping. */
  @IsArray() @ArrayUnique() @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() cqcDomains?: string[];
  @IsString() @IsOptional() @MinLength(3) @MaxLength(200) title?: string;
  @IsUUID() @IsOptional() categoryId?: string;
}

export class AddAssignmentsDto {
  @IsArray() @ArrayMaxSize(200) @IsUUID(undefined, { each: true }) careHomeIds: string[];
  @IsUUID() @IsOptional() ownerId?: string;
}

export class UpdateAssignmentDto {
  @IsUUID() @IsOptional() ownerId?: string | null;
  @IsDateString() @IsOptional() nextReviewDate?: string;
}

export class SubmitReviewDto {
  @IsIn(REVIEW_OUTCOME_STATUSES as unknown as string[]) newStatus: string;
  @IsString() @IsOptional() @MaxLength(3000) comments?: string;
  @IsString() @IsOptional() @MaxLength(60) reviewPeriod?: string;
  @IsIn(RISK_LEVELS) @IsOptional() riskAssessment?: string;
  @IsString() @IsOptional() @MaxLength(500) outcome?: string;
  /** Defaults to today. A review cannot be dated in the future. */
  @IsDateString() @IsOptional() reviewDate?: string;
  @IsString() @IsOptional() @MaxLength(3000) identifiedIssues?: string;
  @IsString() @IsOptional() @MaxLength(3000) recommendedActions?: string;
  /** Only people who can edit the requirement may set this; otherwise it is worked out from the review frequency. */
  @IsDateString() @IsOptional() nextReviewDate?: string;
  @IsArray() @ArrayMaxSize(20) @IsUUID(undefined, { each: true }) @IsOptional() evidenceIds?: string[];
}

export class DecideReviewDto {
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

export class RegisterQueryDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly regionId?: string;
  @IsUUID() @IsOptional() readonly categoryId?: string;
  @IsUUID() @IsOptional() readonly ownerId?: string;
  @IsIn(RISK_LEVELS) @IsOptional() readonly riskLevel?: string;
  @IsIn(CQC_DOMAIN_VALUES) @IsOptional() readonly cqcDomain?: string;
  @IsUUID() @IsOptional() readonly frameworkId?: string;
  @IsUUID() @IsOptional() readonly qualityStatementId?: string;
  @IsUUID() @IsOptional() readonly kloeId?: string;
  @IsUUID() @IsOptional() readonly regulationId?: string;
  @IsIn(CQC_RATING_VALUES) @IsOptional() readonly indicativeRating?: string;
  @IsBooleanString() @IsOptional() readonly overdue?: string;
  @IsBooleanString() @IsOptional() readonly mine?: string;
  @IsBooleanString() @IsOptional() readonly awaitingApproval?: string;
}

export class ScoreQueryDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() regionId?: string;
  @IsUUID() @IsOptional() categoryId?: string;
}

export class ReviewQueueQueryDto extends PaginationOptionsDto {
  @IsIn(['PENDING', 'APPROVED', 'RETURNED']) @IsOptional() readonly approvalStatus?: string;
}

