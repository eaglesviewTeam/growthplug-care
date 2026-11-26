/** A template question as the follow-through seed needs it for scoring. */
export interface SeedQuestion {
  id: string;
  answerType: string;
  weight: number;
  isCritical: boolean;
  options: Array<{ label: string; score: number }> | null;
}

export interface FollowThroughContext {
  organisationId: string;
  year: number;
  homes: Map<string, string>;
  users: Map<string, string>;
  template: { id: string; name: string; passMark: number; questions: SeedQuestion[] };
  /** The audits already created, so new references carry on from them. */
  auditsSoFar: number;
  requirementIds: string[];
}
