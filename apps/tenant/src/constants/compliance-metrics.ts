/** What each general compliance metric tells you, shown under its number. */
export const COMPLIANCE_METRIC_PURPOSE = {
  overall: 'Share of applicable requirements marked compliant',
  compliant: 'Requirements meeting expectations',
  partlyCompliant: 'Requirements with outstanding gaps',
  notCompliant: 'Requirements failing to meet expectations',
  awaitingApproval: 'Reviews submitted for verification',
  notAssessed: 'Requirements awaiting assessment',
  overdueReviews: 'Reviews past their due dates',
} as const;
