import type { RiskLevel } from '@growthplug-care/shared-types';

/** What an action inherits from the record it was raised for. */
export interface ResolvedActionSource {
  careHomeId: string;
  sourceType: 'AUDIT_FINDING' | 'COMPLIANCE_REVIEW' | 'MANUAL';
  sourceId: string | null;
  sourceReference: string | null;
  sourceTitle: string | null;
  description: string | undefined;
  priority: RiskLevel | undefined;
  /** The home's manager, who becomes the responsible manager by default. */
  managerId: string | null;
  defaultTitle?: string;
}
