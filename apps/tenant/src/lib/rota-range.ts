import type { RotaView } from '../interfaces/rota.interface';

const iso = (date: Date) => date.toISOString().slice(0, 10);
const utc = (value: string) => new Date(`${value}T00:00:00Z`);

/** The first and last date of the day, week (from Monday) or month containing `anchor`. */
export function rotaRange(view: RotaView, anchor: string): { from: string; to: string } {
  const start = utc(anchor);
  if (view === 'week') start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  if (view === 'month') start.setUTCDate(1);
  const end = new Date(start);
  if (view === 'week') end.setUTCDate(end.getUTCDate() + 6);
  if (view === 'month') end.setUTCMonth(end.getUTCMonth() + 1, 0);
  return { from: iso(start), to: iso(end) };
}

export function stepRange(view: RotaView, anchor: string, step: -1 | 1): string {
  const date = utc(rotaRange(view, anchor).from);
  if (view === 'month') date.setUTCMonth(date.getUTCMonth() + step);
  else date.setUTCDate(date.getUTCDate() + step * (view === 'week' ? 7 : 1));
  return iso(date);
}
