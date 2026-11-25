/** One late piece of work found by the sweep, in the same shape whatever kind it is. */
export interface OverdueItem {
  organisationId: string;
  /** Used to find the home and regional managers; null when the item belongs to no home. */
  careHomeId: string | null;
  entityId: string;
  /** What it was due, so the days late can be worked out. */
  dueDate: Date;
  /** The permission-checked page to open. */
  link: string;
  /** A reference such as ACT-2026-0004, safe to show. */
  reference: string | null;
}
