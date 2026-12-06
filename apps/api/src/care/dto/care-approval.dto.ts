import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CARE_APPROVAL_KINDS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class ListCareApprovalsDto extends PaginationOptionsDto {
  @IsIn(CARE_APPROVAL_KINDS as unknown as string[]) readonly kind: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class CreateChangeRequestDto {
  @IsString() @MinLength(5) @MaxLength(4000) description: string;
}

export class DecideChangeRequestDto {
  @IsIn(['ACCEPT', 'DECLINE']) decision: 'ACCEPT' | 'DECLINE';
  @IsString() @IsOptional() @MaxLength(2000) note?: string;
}

export class CareSettingsDto {
  @IsBoolean() allowCarePlanSelfApproval: boolean;
}
