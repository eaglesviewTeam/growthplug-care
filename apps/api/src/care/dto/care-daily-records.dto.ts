import { IsOptional, IsUUID, Matches } from 'class-validator';

export class DailyRecordsQueryDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string;
  @IsUUID() @IsOptional() careHomeId?: string;
}
