import type { CqcRating } from './enums.types';

/** How a question can be answered during an inspection. Not applicable drops the question out of the score. */
export const QUESTION_ANSWERS = ['YES', 'NO', 'NOT_APPLICABLE'] as const;
export type QuestionAnswer = (typeof QUESTION_ANSWERS)[number];

export const QUESTION_ANSWER_LABELS: Record<QuestionAnswer, string> = { YES: 'Yes', NO: 'No', NOT_APPLICABLE: 'Not applicable' };

/**
 * One question of a framework item, with the points it carries. Points left empty use the defaults in the active rating
 * rules, so changing the defaults changes every question that has not been given its own.
 */
export interface FrameworkQuestion {
  text: string;
  yesPoints: number | null;
  noPoints: number | null;
  /** Extra points when evidence is attached to a Yes. */
  evidencePoints: number | null;
  /** The required evidence (one line of the item's evidence list) that this question is answered with. */
  evidenceRequirement: string | null;
}

/** The answer to one question of an inspection item. */
export interface QuestionResponse {
  answer: QuestionAnswer | null;
  comment: string | null;
  /** Evidence records attached to this answer. They also appear in Evidence Management. */
  evidenceIds: string[];
  /** Web pages given as evidence instead of, or beside, a file. */
  links?: ResponseLink[];
}

export interface ResponseLink {
  title: string;
  url: string;
}

/** Points rules for questions, and the percentage bands that turn a score into a rating. */
export interface CqcScoringRules {
  defaultYesPoints: number;
  defaultNoPoints: number;
  defaultEvidencePoints: number;
  /** A score above this percentage is Outstanding. */
  outstandingAbovePercent: number;
  /** A score from this percentage up to the Outstanding band is Good. */
  goodFromPercent: number;
  /** A score from this percentage up to the Good band is Requires improvement; below it is Inadequate. */
  requiresImprovementFromPercent: number;
  /** A Yes cannot be submitted without evidence attached. */
  requireEvidenceForYes: boolean;
  /** A person may replace the calculated rating with their own, giving a reason. */
  allowOverride: boolean;
}

export const DEFAULT_CQC_SCORING_RULES: CqcScoringRules = {
  defaultYesPoints: 1,
  defaultNoPoints: 0,
  defaultEvidencePoints: 1,
  outstandingAbovePercent: 70,
  goodFromPercent: 50,
  requiresImprovementFromPercent: 30,
  requireEvidenceForYes: true,
  allowOverride: true,
};

/** What the points came to for one item. */
export interface ItemScore {
  /** Points earned as a percentage of the points available; null when nothing that applies has been answered. */
  score: number | null;
  earned: number;
  available: number;
  rating: CqcRating | null;
  questionsTotal: number;
  questionsAnswered: number;
  questionsNotApplicable: number;
  /** Yes answers with no evidence attached. */
  yesWithoutEvidence: number;
}
