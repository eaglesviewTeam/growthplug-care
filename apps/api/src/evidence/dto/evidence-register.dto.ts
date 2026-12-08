import { ArrayMaxSize, ArrayUnique, IsArray, IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { EVIDENCE_GROUPS, EVIDENCE_SUPPORT_TYPES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { CQC_DOMAIN_VALUES } from '../../compliance/constants/enums.constant';

export class EvidenceLinkInputDto {
  @IsIn(EVIDENCE_SUPPORT_TYPES as unknown as string[]) entityType: string;
  @IsUUID() entityId: string;
}

export class AddEvidenceLinksDto {
  @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => EvidenceLinkInputDto) links: EvidenceLinkInputDto[];
}

export class UpdateEvidenceDetailsDto {
  @IsString() @IsOptional() @MinLength(2) @MaxLength(160) title?: string;
  @IsString() @IsOptional() @MaxLength(80) category?: string;
  @IsString() @IsOptional() @MaxLength(80) source?: string;
  @IsString() @IsOptional() @MaxLength(500) description?: string;
  @IsArray() @ArrayUnique() @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() domains?: string[];
  @IsDateString() @IsOptional() expiryDate?: string;
  @IsDateString() @IsOptional() evidenceDate?: string;
}

export class EvidenceFromRecordDto {
  @IsIn(['Audit', 'Document', 'Incident', 'Complaint', 'TrainingCourse']) recordType: string;
  @IsUUID() recordId: string;
  @IsArray() @ArrayUnique() @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() domains?: string[];
  @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => EvidenceLinkInputDto) @IsOptional() links?: EvidenceLinkInputDto[];
}

export class EvidenceRegisterQueryDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsString() @IsOptional() readonly source?: string;
  @IsIn(['VERIFIED', 'PENDING', 'REJECTED', 'EXPIRED']) @IsOptional() readonly evidenceStatus?: string;
  @IsIn(CQC_DOMAIN_VALUES) @IsOptional() readonly domain?: string;
  @IsIn(EVIDENCE_SUPPORT_TYPES as unknown as string[]) @IsOptional() readonly supportsType?: string;
  @IsUUID() @IsOptional() readonly supportsId?: string;
  @IsIn(EVIDENCE_GROUPS as unknown as string[]) @IsOptional() readonly group?: string;
  /** Shows one piece of evidence, as when a link elsewhere points to it. */
  @IsUUID() @IsOptional() readonly evidenceId?: string;
}
