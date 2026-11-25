import { ASSESSMENT_DEFINITIONS, ASSESSMENT_TYPES, assessmentAnswerProblems, classifyCareDate, nextAssessmentDue, scoreAssessment } from './care.types';

const allAt = (type: keyof typeof ASSESSMENT_DEFINITIONS, pick: 'first' | 'last') =>
  Object.fromEntries(ASSESSMENT_DEFINITIONS[type].questions.map((question) => [question.id, pick === 'first' ? 0 : question.options.length - 1]));

describe('scoreAssessment', () => {
  it.each(ASSESSMENT_TYPES.filter((type) => !ASSESSMENT_DEFINITIONS[type].freeForm))('%s scores zero as the lowest band and the maximum as the highest', (type) => {
    const definition = ASSESSMENT_DEFINITIONS[type];
    const lowest = scoreAssessment(definition, allAt(type, 'first'));
    const highest = scoreAssessment(definition, allAt(type, 'last'));
    expect(lowest.score).toBe(0);
    expect(lowest.riskLevel).toBe('LOW');
    expect(highest.riskLevel).toBe(definition.bands[definition.bands.length - 1].riskLevel);
    // The top band must reach the highest possible score, or a full score would fall outside every band.
    const maximum = definition.questions.reduce((sum, question) => sum + Math.max(...question.options.map((option) => option.points)), 0);
    expect(definition.bands[definition.bands.length - 1].max).toBeGreaterThanOrEqual(maximum);
  });

  it('adds the points of the chosen options for a falls assessment', () => {
    const result = scoreAssessment(ASSESSMENT_DEFINITIONS.FALLS, { history: 2, walking: 2, awareness: 0, medicines: 1, toileting: 1, sight: 1 });
    expect(result.score).toBe(4 + 3 + 0 + 1 + 1 + 1);
    expect(result.riskLevel).toBe('HIGH');
    expect(result.answered).toHaveLength(6);
  });

  it('follows the MUST-style steps for nutrition', () => {
    expect(scoreAssessment(ASSESSMENT_DEFINITIONS.NUTRITION, { bmi: 0, weightLoss: 0, acuteIllness: 0 }).riskLevel).toBe('LOW');
    expect(scoreAssessment(ASSESSMENT_DEFINITIONS.NUTRITION, { bmi: 1, weightLoss: 0, acuteIllness: 0 }).riskLevel).toBe('MEDIUM');
    expect(scoreAssessment(ASSESSMENT_DEFINITIONS.NUTRITION, { bmi: 1, weightLoss: 1, acuteIllness: 0 }).riskLevel).toBe('HIGH');
  });

  it('uses the pain number as the score', () => {
    expect(scoreAssessment(ASSESSMENT_DEFINITIONS.PAIN, { score: 7 }).riskLevel).toBe('HIGH');
    expect(scoreAssessment(ASSESSMENT_DEFINITIONS.PAIN, { score: 10 }).riskLevel).toBe('CRITICAL');
  });

  it('does not score a free-form assessment', () => {
    expect(scoreAssessment(ASSESSMENT_DEFINITIONS.OTHER, {})).toMatchObject({ score: null, riskLevel: null });
  });
});

describe('assessmentAnswerProblems', () => {
  it('lists unanswered questions and answers that are not on the list', () => {
    expect(assessmentAnswerProblems(ASSESSMENT_DEFINITIONS.NUTRITION, {})).toHaveLength(3);
    expect(assessmentAnswerProblems(ASSESSMENT_DEFINITIONS.NUTRITION, { bmi: 0, weightLoss: 0, acuteIllness: 9 })).toHaveLength(1);
    expect(assessmentAnswerProblems(ASSESSMENT_DEFINITIONS.NUTRITION, { bmi: 0, weightLoss: 0, acuteIllness: 1 })).toEqual([]);
    expect(assessmentAnswerProblems(ASSESSMENT_DEFINITIONS.OTHER, {})).toEqual([]);
  });
});

describe('nextAssessmentDue', () => {
  const at = new Date('2026-03-01T10:00:00Z');
  it('repeats pressure ulcer assessments weekly when the risk is high and falls monthly', () => {
    expect(nextAssessmentDue(ASSESSMENT_DEFINITIONS.PRESSURE_ULCER, 'HIGH', at)?.toISOString()).toBe('2026-03-08T10:00:00.000Z');
    expect(nextAssessmentDue(ASSESSMENT_DEFINITIONS.FALLS, 'MEDIUM', at)?.toISOString()).toBe('2026-03-31T10:00:00.000Z');
  });
  it('does not schedule a pre-admission assessment', () => {
    expect(nextAssessmentDue(ASSESSMENT_DEFINITIONS.PRE_ADMISSION, 'HIGH', at)).toBeNull();
  });
});

describe('classifyCareDate', () => {
  const now = new Date('2026-06-10T15:00:00Z');
  it('judges whole days', () => {
    expect(classifyCareDate(null, now)).toBe('NONE');
    expect(classifyCareDate('2026-06-09T23:00:00Z', now)).toBe('OVERDUE');
    expect(classifyCareDate('2026-06-10T01:00:00Z', now)).toBe('DUE_SOON');
    expect(classifyCareDate('2026-06-17T00:00:00Z', now)).toBe('DUE_SOON');
    expect(classifyCareDate('2026-06-18T00:00:00Z', now)).toBe('OK');
  });
});
