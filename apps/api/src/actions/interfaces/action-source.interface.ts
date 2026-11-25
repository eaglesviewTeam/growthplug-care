import type { CorrectiveActionSource, RiskLevel } from '@growthplug-care/shared-types';

/** What an action inherits from the record it was raised for. */
export interface ResolvedActionSource {
  careHomeId: string;
  sourceType: CorrectiveActionSource;
  sourceId: string | null;
  sourceReference: string | null;
  sourceTitle: string | null;
  description: string | undefined;
  priority: RiskLevel | undefined;
  /** The home's manager, who becomes the responsible manager by default. */
  managerId: string | null;
  defaultTitle?: string;
}
