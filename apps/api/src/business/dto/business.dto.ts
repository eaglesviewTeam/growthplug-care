import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { BUDGET_CATEGORIES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const categories = BUDGET_CATEGORIES as unknown as string[];

export class OverviewQueryDto {
  @Type(() => Number) @IsInt() @Min(2000) @Max(2100) @IsOptional() readonly financialYear?: number;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class ListBudgetsDto extends PaginationOptionsDto {
  @Type(() => Number) @IsInt() @Min(2000) @Max(2100) @IsOptional() readonly financialYear?: number;
  /** A home's id, or "organisation" for lines that cover the whole organisation. */
  @IsString() @IsOptional() readonly careHomeId?: string;
  @IsIn(categories) @IsOptional() readonly category?: string;
}

export class SaveBudgetDto {
  /** Leave out for a line that covers the whole organisation. */
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsInt() @Min(2000) @Max(2100) financialYear: number;
  /** Calendar month 1 to 12. Leave out for a whole-year line. */
  @IsInt() @Min(1) @Max(12) @IsOptional() month?: number;
  @IsIn(categories) category: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1_000_000_000) budgetAmount: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1_000_000_000) @IsOptional() actualAmount?: number;
  @IsString() @IsOptional() @MaxLength(1000) notes?: string;
}

export class UpdateBudgetDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1_000_000_000) @IsOptional() budgetAmount?: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1_000_000_000) @IsOptional() actualAmount?: number;
  @IsString() @IsOptional() @MaxLength(1000) notes?: string;
}

export class RefreshActualsDto {
  @IsInt() @Min(2000) @Max(2100) financialYear: number;
  @IsUUID() @IsOptional() careHomeId?: string;
}

export class ListContractsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly supplierId?: string;
  @IsUUID() @IsOptional() readonly ownerId?: string;
  /** Only contracts whose term ends within 90 days. */
  @IsString() @IsOptional() readonly expiring?: string;
}

export class SaveContractDto {
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() supplierId?: string;
  @IsString() @IsOptional() @MaxLength(160) counterparty?: string;
  @IsDateString() startDate: string;
  @IsDateString() @IsOptional() endDate?: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1_000_000_000) @IsOptional() value?: number;
  @IsDateString() @IsOptional() renewalDate?: string;
  @IsInt() @Min(0) @Max(730) @IsOptional() noticeDays?: number;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsBoolean() @IsOptional() autoRenews?: boolean;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class UpdateContractDto {
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsUUID() @IsOptional() supplierId?: string;
  @IsString() @IsOptional() @MaxLength(160) counterparty?: string;
  @IsDateString() @IsOptional() startDate?: string;
  @IsDateString() @IsOptional() endDate?: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1_000_000_000) @IsOptional() value?: number;
  @IsDateString() @IsOptional() renewalDate?: string;
  @IsInt() @Min(0) @Max(730) @IsOptional() noticeDays?: number;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsBoolean() @IsOptional() autoRenews?: boolean;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class TerminateContractDto {
  @IsString() @MinLength(5) @MaxLength(1000) reason: string;
}

export class ListLicencesDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  /** Only licences renewing within 60 days or already past their renewal date. */
  @IsString() @IsOptional() readonly renewing?: string;
}

export class SaveLicenceDto {
  @IsString() @MinLength(2) @MaxLength(160) name: string;
  @IsString() @IsOptional() @MaxLength(160) vendor?: string;
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsInt() @Min(1) @Max(1_000_000) seats: number;
  @IsInt() @Min(0) @Max(1_000_000) @IsOptional() seatsUsed?: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1_000_000_000) @IsOptional() annualCost?: number;
  @IsDateString() @IsOptional() renewalDate?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class UpdateLicenceDto {
  @IsString() @MinLength(2) @MaxLength(160) @IsOptional() name?: string;
  @IsString() @IsOptional() @MaxLength(160) vendor?: string;
  @IsInt() @Min(1) @Max(1_000_000) @IsOptional() seats?: number;
  @IsInt() @Min(0) @Max(1_000_000) @IsOptional() seatsUsed?: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1_000_000_000) @IsOptional() annualCost?: number;
  @IsDateString() @IsOptional() renewalDate?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class ListItAssetsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(['EXPIRING', 'EXPIRED']) @IsOptional() readonly warranty?: string;
}
