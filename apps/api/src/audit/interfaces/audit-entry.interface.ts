export interface AuditEntryInput {
  action: string;
  entityType: string;
  entityId?: string | null;
  careHomeId?: string | null;
  organisationId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}
