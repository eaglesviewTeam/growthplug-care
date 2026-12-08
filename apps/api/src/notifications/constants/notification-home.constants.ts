/**
 * Where a notification's link points, and which database table holds that record, so the record's care home can be
 * found. Links look like "/incidents/detail/?id=<id>". A link to anything else, such as a list page, has no care home.
 * Each value is a Prisma client key, and each of those records has a careHomeId.
 */
export const NOTIFICATION_LINK_RECORDS: Readonly<Record<string, string>> = {
  '/compliance/detail': 'complianceAssignment',
  '/audits/detail': 'audit',
  '/actions/detail': 'correctiveAction',
  '/incidents/detail': 'incident',
  '/risks/detail': 'risk',
  '/complaints/detail': 'complaint',
  '/safeguarding/detail': 'safeguardingCase',
  '/residents/detail': 'resident',
  '/care/residents/detail': 'resident',
  '/care/plans/detail': 'carePlan',
  '/assets/detail': 'asset',
  '/maintenance/detail': 'workOrder',
  '/housekeeping/checks/detail': 'cleaningCheck',
  '/housekeeping/outbreaks/detail': 'ipcOutbreak',
  '/procurement/detail': 'purchaseRequest',
  '/procurement/orders/detail': 'purchaseOrder',
  '/continuity/detail': 'continuityPlan',
  '/transport/detail': 'vehicle',
  '/transport/bookings/detail': 'transportBooking',
  '/business/contracts/detail': 'businessContract',
  '/insights/detail': 'insight',
  '/documents/detail': 'document',
};
