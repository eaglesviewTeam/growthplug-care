/** The parts of a CQC register location record this app reads. Every field is optional because the register is not ours. */
export interface CqcRegisterLocation {
  currentRatings?: { overall?: { rating?: string } };
  reports?: Array<{
    linkId?: string;
    reportLinkId?: string;
    reportDate?: string;
    firstVisitDate?: string;
    reportType?: string;
    reportUri?: string;
  }>;
}
