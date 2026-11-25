import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ESCALATION_TRIGGERS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { ESCALATION_RULE_NAME_LENGTH, MAX_ESCALATION_AFTER_DAYS, MAX_ESCALATION_NAMED_USERS } from '../constants/escalation.constants';

export class CreateEscalationRuleDto {
  @IsString() @MinLength(3) @MaxLength(ESCALATION_RULE_NAME_LENGTH) readonly name!: string;
  @IsIn(ESCALATION_TRIGGERS as unknown as string[]) readonly trigger!: string;
  @IsInt() @Min(0) @Max(MAX_ESCALATION_AFTER_DAYS) readonly afterDays!: number;
  @IsBoolean() readonly notifyHomeManager!: boolean;
  @IsBoolean() readonly notifyRegionalManager!: boolean;
  @IsArray() @ArrayMaxSize(MAX_ESCALATION_NAMED_USERS) @IsUUID('all', { each: true }) readonly notifyUserIds!: string[];
  @IsBoolean() @IsOptional() readonly isActive?: boolean;
}

export class UpdateEscalationRuleDto {
  @IsString() @MinLength(3) @MaxLength(ESCALATION_RULE_NAME_LENGTH) @IsOptional() readonly name?: string;
  @IsIn(ESCALATION_TRIGGERS as unknown as string[]) @IsOptional() readonly trigger?: string;
  @IsInt() @Min(0) @Max(MAX_ESCALATION_AFTER_DAYS) @IsOptional() readonly afterDays?: number;
  @IsBoolean() @IsOptional() readonly notifyHomeManager?: boolean;
  @IsBoolean() @IsOptional() readonly notifyRegionalManager?: boolean;
  @IsArray() @ArrayMaxSize(MAX_ESCALATION_NAMED_USERS) @IsUUID('all', { each: true }) @IsOptional() readonly notifyUserIds?: string[];
  @IsBoolean() @IsOptional() readonly isActive?: boolean;
}

export class ListEscalationRulesDto extends PaginationOptionsDto {
  @IsIn(ESCALATION_TRIGGERS as unknown as string[]) @IsOptional() readonly trigger?: string;
}
