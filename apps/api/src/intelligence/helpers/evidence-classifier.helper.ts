import { EVIDENCE_CATEGORIES } from '@growthplug-care/shared-types';
import { REQUIREMENT_CANDIDATES_FOR_AI, REQUIREMENT_MATCH_THRESHOLD } from '../constants/intelligence.constants';
import { coverage, tokenSet, tokenize } from './text-similarity.helper';

export interface ClassifiableEvidence {
  fileName: string;
  title: string;
  description?: string | null;
  category?: string | null;
}

export interface RequirementCandidate {
  id: string;
  reference: string;
  title: string;
  categoryName: string;
}

export interface ClassificationSuggestion {
  suggestedCategory: string;
  suggestedTitle: string | null;
  suggestedRequirementId: string | null;
  /** 0 to 1, two decimal places. */
  confidence: number;
}

/** Words that point to each category. A word counts once however often it appears. */
export const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'Policy or procedure': ['policy', 'procedure', 'protocol', 'guidance', 'standard', 'operating', 'sop'],
  'Training certificate': ['training', 'certificate', 'course', 'induction', 'competency', 'attendance', 'qualification', 'moving', 'handling', 'safeguarding'],
  'Audit report': ['audit', 'inspection', 'review', 'findings', 'spot', 'check', 'monitoring'],
  'Inspection or certificate': ['certificate', 'inspection', 'gas', 'electrical', 'eicr', 'legionella', 'portable', 'appliance', 'pat', 'registration', 'licence'],
  'Meeting minutes': ['minutes', 'meeting', 'agenda', 'attendance', 'committee', 'huddle'],
  'Risk assessment': ['risk', 'assessment', 'hazard', 'coshh', 'mitigation'],
  'Maintenance or safety record': ['maintenance', 'repair', 'service', 'servicing', 'safety', 'equipment', 'lift', 'hoist', 'boiler', 'test'],
  'Fire safety record': ['fire', 'alarm', 'drill', 'evacuation', 'extinguisher', 'emergency', 'lighting', 'peep'],
  'Medication record': ['medication', 'medicine', 'mar', 'controlled', 'drug', 'prescription', 'pharmacy'],
  'Infection control record': ['infection', 'ipc', 'hygiene', 'cleaning', 'outbreak', 'sanitising', 'handwashing'],
  'Staff record': ['staff', 'dbs', 'recruitment', 'supervision', 'appraisal', 'rota', 'contract', 'employee'],
  'Insurance or contract': ['insurance', 'contract', 'agreement', 'liability', 'policy', 'supplier', 'warranty'],
};

const FALLBACK_CATEGORY = 'Other';
const FILE_LIKE_TITLE = /[_\-.]{1}|\d{6,}/;

const round = (value: number) => Math.round(value * 100) / 100;

/** A file name written for people: no extension, separators become spaces, first letter capital. */
export function prettifyFileName(fileName: string): string {
  const withoutExtension = fileName.replace(/\.[A-Za-z0-9]{2,5}$/, '');
  const spaced = withoutExtension.replace(/[_\-.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
  if (!spaced) return fileName;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function categoryScores(words: Set<string>): Array<{ category: string; score: number }> {
  return Object.entries(CATEGORY_KEYWORDS)
    .map(([category, keywords]) => {
      const hits = keywords.filter((keyword) => words.has(keyword)).length;
      // Two hits is already a strong signal for a short file name, so the score saturates at three.
      return { category, score: Math.min(1, hits / 3) };
    })
    .sort((left, right) => right.score - left.score);
}

/** Picks a category, a matching requirement and a clearer title from the file name, title and description alone. */
export function classifyEvidence(evidence: ClassifiableEvidence, requirements: RequirementCandidate[]): ClassificationSuggestion {
  const words = tokenSet(evidence.fileName, evidence.title, evidence.description, evidence.category);
  const [best] = categoryScores(new Set([...words]));
  const category = best && best.score > 0 ? best.category : FALLBACK_CATEGORY;
  const categoryScore = best?.score ?? 0;

  const match = bestRequirement(words, requirements);
  const confidence = match ? 0.6 * match.score + 0.4 * categoryScore : 0.8 * categoryScore;

  const looksLikeFileName = !evidence.title.trim() || evidence.title.trim() === evidence.fileName || FILE_LIKE_TITLE.test(evidence.title.trim());
  const prettyTitle = prettifyFileName(evidence.fileName);
  const suggestedTitle = looksLikeFileName && prettyTitle !== evidence.title ? prettyTitle.slice(0, 160) : null;

  return {
    suggestedCategory: category,
    suggestedTitle,
    suggestedRequirementId: match?.requirement.id ?? null,
    confidence: round(Math.min(1, confidence)),
  };
}

export function bestRequirement(words: Set<string>, requirements: RequirementCandidate[]): { requirement: RequirementCandidate; score: number } | null {
  let best: { requirement: RequirementCandidate; score: number } | null = null;
  for (const requirement of requirements) {
    const { score } = coverage(words, tokenSet(requirement.title));
    if (score >= REQUIREMENT_MATCH_THRESHOLD && (!best || score > best.score)) best = { requirement, score };
  }
  return best;
}

/** The few requirements worth showing the model, best first. */
export function candidateRequirements(evidence: ClassifiableEvidence, requirements: RequirementCandidate[]): RequirementCandidate[] {
  const words = tokenSet(evidence.fileName, evidence.title, evidence.description, evidence.category);
  return requirements
    .map((requirement) => ({ requirement, score: coverage(words, tokenSet(requirement.title, requirement.categoryName)).score }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, REQUIREMENT_CANDIDATES_FOR_AI)
    .map((entry) => entry.requirement);
}

export interface RefinedClassification {
  category: string;
  title: string | null;
  requirementReference: string | null;
  confidence: number;
}

/**
 * Checks what the model returned against what was offered. Anything that was not offered (a category
 * that does not exist, a requirement that was not a candidate) is rejected, so the model can only choose.
 */
export function validateRefinement(raw: unknown, allowedCategories: readonly string[], candidateReferences: readonly string[]): RefinedClassification | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const category = typeof value['category'] === 'string' ? value['category'].trim() : '';
  if (!allowedCategories.includes(category)) return null;
  const title = typeof value['title'] === 'string' && value['title'].trim() ? value['title'].trim().slice(0, 160) : null;
  const reference = typeof value['requirementReference'] === 'string' ? value['requirementReference'].trim() : '';
  const requirementReference = reference && candidateReferences.includes(reference) ? reference : null;
  const confidence = typeof value['confidence'] === 'number' && Number.isFinite(value['confidence']) ? Math.min(1, Math.max(0, value['confidence'])) : NaN;
  if (Number.isNaN(confidence)) return null;
  return { category, title, requirementReference, confidence: round(confidence) };
}

export const ALLOWED_CLASSIFICATION_CATEGORIES: readonly string[] = EVIDENCE_CATEGORIES;
export { tokenize };
