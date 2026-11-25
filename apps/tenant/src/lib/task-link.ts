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
  return null;
}
