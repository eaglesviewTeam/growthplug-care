import type { InsightKind, InsightEvidence, RiskLevel } from '@growthplug-care/shared-types';

/** What a generator proposes. The service turns it into a stored insight (or leaves an existing one alone). */
export interface InsightCandidate {
  kind: InsightKind;
  /** Stable key, so running the generators twice never creates the same insight twice. */
  sourceKey: string;
  careHomeId: string | null;
  title: string;
  summary: string;
  severity: RiskLevel;
  score: number | null;
  recommendation: string;
  evidence: InsightEvidence;
}

export interface GeneratorResult {
  kind: InsightKind;
  candidates: InsightCandidate[];
}
