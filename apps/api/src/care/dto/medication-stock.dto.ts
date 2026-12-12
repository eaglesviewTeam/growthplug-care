import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { STOCK_MOVEMENT_KINDS } from '@growthplug-care/shared-types';

export class CreateStockDto {
  @IsUUID() medicationId: string;
  @IsBoolean() @IsOptional() isControlled?: boolean;
  @IsString() @IsOptional() @MaxLength(30) unit?: string;
  @IsInt() @Min(0) @Max(100000) @IsOptional() reorderLevel?: number;
  @IsInt() @Min(0) @Max(100000) @IsOptional() openingQuantity?: number;
  @IsUUID() @IsOptional() witnessUserId?: string;
}

export class MoveStockDto {
  @IsIn(STOCK_MOVEMENT_KINDS as unknown as string[]) kind: string;
  /** The amount for received, used or disposed; the counted balance for a correction. */
  @IsInt() @Min(0) @Max(100000) quantity: number;
  @IsString() @IsOptional() @MaxLength(500) reason?: string;
  @IsUUID() @IsOptional() witnessUserId?: string;
}

export class ListStockDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() residentId?: string;
  @IsOptional() controlledOnly?: string;
}
