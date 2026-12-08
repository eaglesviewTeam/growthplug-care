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

/** One inspection item that needs an improvement action. */
export interface InspectionItemActionInput {
  itemId: string;
  careHomeId: string;
  inspectionReference: string;
  inspectionName: string;
  itemReference: string;
  itemTitle: string;
  rating: string;
  score: number | null;
  /** Used instead of the default title, when someone gave one. */
  title?: string;
}

/** A complaint that someone said needs investigating. */
export interface ComplaintInvestigationInput {
  complaintId: string;
  careHomeId: string;
  reference: string;
  category: string;
  severity: RiskLevel | null;
  /** The person handling the complaint, when there is one, owns the investigation. */
  ownerId: string | null;
}
