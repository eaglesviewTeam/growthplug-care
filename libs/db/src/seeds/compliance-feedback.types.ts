import type { CqcDomain, CqcRating, LessonShareScope, LessonSourceGroup, LessonStatus } from '@growthplug-care/shared-types';

export interface ComplianceFeedbackSeedContext {
  organisationId: string;
  year: number;
  /** Care home id by code, for example OAK. */
  homes: Map<string, string>;
  /** User id by demo key, for example oakfield. */
  users: Map<string, string>;
}

export interface ComplianceFeedbackSeedCounts {
  outcomes: number;
  compliments: number;
  lessons: number;
}

export interface DemoInspectionOutcome {
  home: string;
  monthsAgo: number;
  overall: CqcRating;
  domains: Record<CqcDomain, CqcRating>;
  summary: string;
}

export interface DemoCompliment {
  home: string;
  daysAgo: number;
  providerType: string;
  providerName: string | null;
  channel: string;
  nature: string;
  details: string;
  receivedBy: string;
  staff: string[];
  acknowledged: boolean;
  shared: boolean;
}

export interface DemoLesson {
  home: string | null;
  daysAgo: number;
  title: string;
  whatHappened: string;
  whatWeLearned: string;
  whatWeWillChange: string;
  sourceGroup: LessonSourceGroup;
  /** The title of the demo action the lesson came from, if any. */
  actionTitle?: string;
  shareScope: LessonShareScope;
  status: LessonStatus;
  owner: string;
}
