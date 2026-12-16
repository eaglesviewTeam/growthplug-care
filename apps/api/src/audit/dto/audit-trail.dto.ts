import { IsString, IsUUID } from 'class-validator';

export class AuditTrailQueryDto {
  @IsString() entityType: string;
  @IsUUID() entityId: string;
}
