export interface FieldChange {
  field: string;
  from: string | null;
  to: string | null;
}

const show = (value: unknown): string | null => {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (Array.isArray(value)) return value.length ? value.join(', ') : null;
  return String(value);
};

/**
 * Compares a record before and after an edit, for the fields given with their readable names. Only fields the edit
 * actually sent (not undefined) and that differ are listed, so the trail says exactly what changed.
 */
export function diffChanges(before: Record<string, unknown>, after: Record<string, unknown>, labels: Record<string, string>): FieldChange[] {
  const changes: FieldChange[] = [];
  for (const [key, label] of Object.entries(labels)) {
    if (after[key] === undefined) continue;
    const from = show(before[key]);
    const to = show(after[key]);
    if (from !== to) changes.push({ field: label, from, to });
  }
  return changes;
}
