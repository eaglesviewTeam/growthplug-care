import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { MANUAL_ROOM_STATUSES, ROOM_STATUSES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export const MAX_ROOM_CAPACITY = 6;

export class CreateRoomDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(1) @MaxLength(60) name: string;
  @IsString() @IsOptional() @MaxLength(40) floor?: string;
  @IsString() @IsOptional() @MaxLength(60) roomType?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_ROOM_CAPACITY) @IsOptional() capacity?: number;
  @IsString() @IsOptional() @MaxLength(500) notes?: string;
}

export class UpdateRoomDto {
  @IsString() @MinLength(1) @MaxLength(60) @IsOptional() name?: string;
  @IsString() @IsOptional() @MaxLength(40) floor?: string;
  @IsString() @IsOptional() @MaxLength(60) roomType?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_ROOM_CAPACITY) @IsOptional() capacity?: number;
  /** Only AVAILABLE or OUT_OF_SERVICE can be set by hand; the rest follow from who lives in the room. */
  @IsIn(MANUAL_ROOM_STATUSES as unknown as string[]) @IsOptional() status?: string;
  @IsString() @IsOptional() @MaxLength(500) notes?: string;
}

export class ListRoomsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(ROOM_STATUSES as unknown as string[]) @IsOptional() readonly roomStatus?: string;
}
