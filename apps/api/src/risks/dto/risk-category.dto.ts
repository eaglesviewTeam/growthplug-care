import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateRiskCategoryDto {
  @IsString() @MinLength(2) @MaxLength(80) name: string;
  /** Left out, the category is offered to every care home. */
  @IsUUID() @IsOptional() careHomeId?: string;
}

export class RiskCategoryQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class DuplicateRiskDto {
  /** Copy the risk to another care home; left out, it is copied within the same home. */
  @IsUUID() @IsOptional() careHomeId?: string;
}

export class LinkRiskActionDto {
  @IsUUID() actionId: string;
}
