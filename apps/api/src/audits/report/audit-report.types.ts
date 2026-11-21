import type { AuditDetail } from '@growthplug-care/shared-types';

export interface AuditReportSectionScore {
  title: string;
  earned: number;
  possible: number;
  /** Whole percentage, or null when nothing in the section was scored. */
  percentage: number | null;
}

/** Everything the PDF needs, gathered up front so rendering does no database work. */
export interface AuditReportModel {
  organisationName: string;
  detail: AuditDetail;
  sectionScores: AuditReportSectionScore[];
  /** File names for the evidence attached to each question. */
  fileNames: Map<string, string>;
  generatedAt: Date;
}
