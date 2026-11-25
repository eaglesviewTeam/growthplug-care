import { ALLOWED_CLASSIFICATION_CATEGORIES, bestRequirement, candidateRequirements, classifyEvidence, prettifyFileName, validateRefinement, type RequirementCandidate } from './evidence-classifier.helper';
import { tokenSet } from './text-similarity.helper';

const requirements: RequirementCandidate[] = [
  { id: 'r1', reference: 'COMP-2026-0001', title: 'Fire risk assessment reviewed annually', categoryName: 'Health and safety' },
  { id: 'r2', reference: 'COMP-2026-0002', title: 'Medication administration records', categoryName: 'Medication' },
  { id: 'r3', reference: 'COMP-2026-0003', title: 'Staff safeguarding training', categoryName: 'Workforce' },
];

describe('classifyEvidence', () => {
  it('suggests a fire safety category and the fire risk requirement', () => {
    const result = classifyEvidence({ fileName: 'Fire_Risk_Assessment_2026.pdf', title: 'Fire_Risk_Assessment_2026.pdf', description: 'Annual fire alarm and drill review' }, requirements);
    expect(result.suggestedCategory).toBe('Fire safety record');
    expect(result.suggestedRequirementId).toBe('r1');
    expect(result.confidence).toBeGreaterThan(0.5);
    expect(result.suggestedTitle).toBe('Fire Risk Assessment 2026');
  });

  it('falls back to Other with low confidence when nothing matches', () => {
    const result = classifyEvidence({ fileName: 'scan0001.pdf', title: 'Letter' }, requirements);
    expect(result.suggestedCategory).toBe('Other');
    expect(result.suggestedRequirementId).toBeNull();
    expect(result.confidence).toBe(0);
  });

  it('keeps a title a person wrote', () => {
    const result = classifyEvidence({ fileName: 'a.pdf', title: 'Annual medication audit summary' }, requirements);
    expect(result.suggestedTitle).toBeNull();
  });

  it('needs at least two shared words for a multi-word requirement', () => {
    expect(bestRequirement(tokenSet('assessment'), requirements)).toBeNull();
    expect(bestRequirement(tokenSet('medication records for March'), requirements)?.requirement.id).toBe('r2');
  });
});

describe('candidates and refinement validation', () => {
  it('lists only requirements that share words with the evidence', () => {
    const candidates = candidateRequirements({ fileName: 'safeguarding training register.xlsx', title: 'Register' }, requirements);
    expect(candidates.map((entry) => entry.id)).toEqual(['r3']);
  });

  it('accepts a well-formed model answer', () => {
    const refined = validateRefinement({ category: 'Fire safety record', title: 'Fire risk assessment 2026', requirementReference: 'COMP-2026-0001', confidence: 0.9 }, ALLOWED_CLASSIFICATION_CATEGORIES, ['COMP-2026-0001']);
    expect(refined).toEqual({ category: 'Fire safety record', title: 'Fire risk assessment 2026', requirementReference: 'COMP-2026-0001', confidence: 0.9 });
  });

  it('rejects an invented category and ignores an invented requirement', () => {
    expect(validateRefinement({ category: 'Secret', confidence: 0.5 }, ALLOWED_CLASSIFICATION_CATEGORIES, [])).toBeNull();
    expect(validateRefinement({ category: 'Other', requirementReference: 'COMP-9999', confidence: 0.4 }, ALLOWED_CLASSIFICATION_CATEGORIES, ['COMP-2026-0001'])?.requirementReference).toBeNull();
    expect(validateRefinement({ category: 'Other', confidence: 'high' }, ALLOWED_CLASSIFICATION_CATEGORIES, [])).toBeNull();
  });

  it('prettifies file names', () => {
    expect(prettifyFileName('gas-safety_certificate.PDF')).toBe('Gas safety certificate');
  });
});
