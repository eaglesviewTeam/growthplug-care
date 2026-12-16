import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, Max, Min, ValidateNested } from 'class-validator';
import { RISK_LEVELS } from '@growthplug-care/shared-types';
import { SLA_MAX_DAYS } from '../constants/action.constants';

class ActionSlaRuleDto {
  @IsIn(RISK_LEVELS as unknown as string[]) riskLevel: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(SLA_MAX_DAYS) days: number;
}

export class SaveActionSlaDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(4) @ValidateNested({ each: true }) @Type(() => ActionSlaRuleDto) rules: ActionSlaRuleDto[];
}
