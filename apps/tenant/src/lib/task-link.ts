/** The page a task points at, so every kind of work item opens its record from the task list. */
export function taskLink(task: { sourceType: string | null; sourceId: string | null }): string | null {
  if (!task.sourceId) return null;
  if (task.sourceType === 'ComplianceAssignment') return `/compliance/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'Audit') return `/audits/detail/?id=${task.sourceId}`;
  if (task.sourceType === 'CorrectiveAction') return `/actions/detail/?id=${task.sourceId}`;
  return null;
}
