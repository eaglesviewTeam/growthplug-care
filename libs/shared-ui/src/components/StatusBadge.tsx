import type { StatusBadgeProps } from '../interfaces/ui.interface';

export function StatusBadge({ tone, children }: StatusBadgeProps) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

/** Looks a status up in one of the tone maps and renders it. */
export function StatusFrom({ map, value }: { map: Record<string, { tone: StatusBadgeProps['tone']; label: string }>; value: string }) {
  const entry = map[value] ?? { tone: 'n' as const, label: value };
  return <StatusBadge tone={entry.tone}>{entry.label}</StatusBadge>;
}
