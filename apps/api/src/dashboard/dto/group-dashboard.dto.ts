import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class GroupDashboardQueryDto {
  @IsUUID() @IsOptional() regionId?: string;
  @IsUUID() @IsOptional() careHomeId?: string;
  /** First day of the period, YYYY-MM-DD. */
  @IsDateString() @IsOptional() from?: string;
  /** Last day of the period, YYYY-MM-DD. */
  @IsDateString() @IsOptional() to?: string;
}
