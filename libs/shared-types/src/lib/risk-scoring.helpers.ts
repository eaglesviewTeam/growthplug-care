import type { ControlEffectiveness, RiskBand, RiskBandThresholds, RiskScoringModelInput } from './risk.types';

const MIN_MATRIX_SIZE = 3;
const MAX_MATRIX_SIZE = 7;
const MAX_LABEL_LENGTH = 40;
const CONTROL_LEVELS: ControlEffectiveness[] = ['NONE', 'WEAK', 'PARTIAL', 'STRONG'];
const DAY_MS = 86_400_000;

/** The 5 x 5 matrix used until an organisation saves its own. */
export const DEFAULT_RISK_SCORING_MODEL: RiskScoringModelInput = {
  likelihoodLabels: ['Rare', 'Unlikely', 'Possible', 'Likely', 'Almost certain'],
  impactLabels: ['Negligible', 'Minor', 'Moderate', 'Major', 'Catastrophic'],
  bandThresholds: { low: 4, medium: 9, high: 16 },
  controlReductions: { NONE: 0, WEAK: 0.25, PARTIAL: 0.5, STRONG: 0.75 },
};

export const maxRiskScore = (model: RiskScoringModelInput): number => model.likelihoodLabels.length * model.impactLabels.length;

export const inherentRiskScore = (likelihood: number, impact: number): number => likelihood * impact;

/** Controls take a share off the inherent score; a risk with no controls keeps its full score. */
export function residualRiskScore(inherent: number, effectiveness: ControlEffectiveness, model: RiskScoringModelInput): number {
  if (effectiveness === 'NONE') return inherent;
  const reduction = model.controlReductions[effectiveness] ?? 0;
  return Math.max(1, Math.round(inherent * (1 - reduction)));
}

export function riskBandFor(score: number, thresholds: RiskBandThresholds): RiskBand {
  if (score <= thresholds.low) return 'LOW';
  if (score <= thresholds.medium) return 'MEDIUM';
  if (score <= thresholds.high) return 'HIGH';
  return 'CRITICAL';
}

/** Null when the rating fits the matrix, otherwise a sentence that says what is wrong. */
export function validateRiskRating(model: RiskScoringModelInput, likelihood: number, impact: number): string | null {
  if (!Number.isInteger(likelihood) || likelihood < 1 || likelihood > model.likelihoodLabels.length) return `Likelihood must be a whole number from 1 to ${model.likelihoodLabels.length}.`;
  if (!Number.isInteger(impact) || impact < 1 || impact > model.impactLabels.length) return `Impact must be a whole number from 1 to ${model.impactLabels.length}.`;
  return null;
}

/** Null when the model can be saved, otherwise a sentence that says what is wrong. */
export function validateRiskScoringModel(model: RiskScoringModelInput): string | null {
  for (const [name, labels] of [['likelihood', model.likelihoodLabels], ['impact', model.impactLabels]] as const) {
    if (labels.length < MIN_MATRIX_SIZE || labels.length > MAX_MATRIX_SIZE) return `Use between ${MIN_MATRIX_SIZE} and ${MAX_MATRIX_SIZE} ${name} levels.`;
    if (labels.some((label) => !label.trim() || label.length > MAX_LABEL_LENGTH)) return `Every ${name} level needs a name of up to ${MAX_LABEL_LENGTH} characters.`;
    if (new Set(labels.map((label) => label.trim().toLowerCase())).size !== labels.length) return `The ${name} level names must all be different.`;
  }
  const { low, medium, high } = model.bandThresholds;
  const top = maxRiskScore(model);
  if (![low, medium, high].every(Number.isInteger) || low < 1) return 'The band limits must be whole numbers of at least 1.';
  if (!(low < medium && medium < high)) return 'The band limits must rise: low, then medium, then high.';
  if (high >= top) return `The high limit must be below the highest possible score (${top}) so a critical band exists.`;
  for (const level of CONTROL_LEVELS) {
    const reduction = model.controlReductions[level];
    if (typeof reduction !== 'number' || Number.isNaN(reduction) || reduction < 0 || reduction >= 1) return 'Each control reduction must be between 0 and 1 (for example 0.5 removes half the score).';
  }
  if (model.controlReductions.NONE !== 0) return 'No controls cannot reduce the score.';
  const ordered = CONTROL_LEVELS.map((level) => model.controlReductions[level]);
  if (ordered.some((value, index) => index > 0 && value < ordered[index - 1])) return 'Stronger controls must reduce the score at least as much as weaker ones.';
  return null;
}

/**
 * A residual score has no position of its own on the grid, so it is placed by keeping the impact and
 * lowering the likelihood: controls make the event less likely rather than less harmful.
 */
export function residualGridPosition(impact: number, residualScore: number, model: RiskScoringModelInput): { likelihood: number; impact: number } {
  const likelihood = Math.min(model.likelihoodLabels.length, Math.max(1, Math.round(residualScore / impact)));
  return { likelihood, impact };
}

/** The residual scores that land in one grid cell, so a cell can be turned into a list filter. */
export function residualScoresForCell(likelihood: number, impact: number, model: RiskScoringModelInput): number[] {
  const scores: number[] = [];
  for (let score = 1; score <= maxRiskScore(model); score++) if (residualGridPosition(impact, score, model).likelihood === likelihood) scores.push(score);
  return scores;
}

/** The scores that fall in a band, as an inclusive range, for list filters. */
export function bandScoreRange(band: RiskBand, model: RiskScoringModelInput): { min: number; max: number } {
  const { low, medium, high } = model.bandThresholds;
  const top = maxRiskScore(model);
  if (band === 'LOW') return { min: 1, max: low };
  if (band === 'MEDIUM') return { min: low + 1, max: medium };
  if (band === 'HIGH') return { min: medium + 1, max: high };
  return { min: high + 1, max: top };
}

/** The next review date: today plus the band's interval, or the number of days the reviewer chose. */
export function nextRiskReviewDate(from: Date, band: RiskBand, daysByBand: Record<RiskBand, number>, overrideDays?: number): Date {
  const days = overrideDays && overrideDays > 0 ? overrideDays : daysByBand[band];
  const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  return new Date(start.getTime() + days * DAY_MS);
}
