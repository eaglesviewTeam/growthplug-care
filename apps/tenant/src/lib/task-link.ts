/** The page a task points at, so every kind of work item opens its record from the task list. */
export function taskLink(task: { sourceType: string | null; sourceId: string | null }): string | null {
  if (!task.sourceId) return null;
  if (task.sourceType === 'ComplianceAssignment') return `/compliance/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'Audit') return `/audits/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'CorrectiveAction') return `/actions/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'Incident') return `/incidents/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'SafeguardingCase') return `/safeguarding/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'Risk') return `/risks/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'Complaint') return `/complaints/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'Document') return `/documents/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'DocumentAcknowledgement') return '/documents/acknowledgements/';
  if (task.sourceType === 'Resident') return `/residents/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'CarePlan') return `/care/plans/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'WorkOrder') return `/maintenance/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'Asset') return `/assets/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'CleaningCheck') return `/housekeeping/checks/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'IpcOutbreak') return `/housekeeping/outbreaks/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'PurchaseRequest') return `/procurement/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'PurchaseOrder') return `/procurement/orders/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'BusinessContract') return `/business/contracts/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'PreparednessCheck') return `/continuity/?tab=checks&ref=${task.sourceId}`;
  if (task.sourceType === 'ContinuityPlan') return `/continuity/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'TransportBooking') return `/transport/bookings/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'Vehicle') return `/transport/detail/?id=${task.sourceId}`;
  return null;
}
