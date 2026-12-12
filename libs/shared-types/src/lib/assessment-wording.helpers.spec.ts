import { applyAssessmentWording, assessmentWordingProblems, trimAssessmentWording } from './assessment-wording.helpers';
import { ASSESSMENT_DEFINITIONS, scoreAssessment } from './care.types';

const falls = ASSESSMENT_DEFINITIONS.FALLS;

describe('assessment wording', () => {
  const wording = { questions: { history: { label: 'Falls in the past year', options: ['Never', 'Once', 'Twice or more'] } } };

  it('changes the words and leaves the points, bands and review days alone', () => {
    const changed = applyAssessmentWording(falls, wording);
    expect(changed.questions[0].label).toBe('Falls in the past year');
    expect(changed.questions[0].options.map((o) => o.label)).toEqual(['Never', 'Once', 'Twice or more']);
    expect(changed.questions[0].options.map((o) => o.points)).toEqual(falls.questions[0].options.map((o) => o.points));
    expect(changed.bands).toBe(falls.bands);
    expect(changed.reviewDays).toBe(falls.reviewDays);
  });

  it('scores the same answers the same way whatever the words are', () => {
    const answers = { history: 2, walking: 1, awareness: 1, medicines: 0, toileting: 1, sight: 1 };
    expect(scoreAssessment(applyAssessmentWording(falls, wording), answers).score).toBe(scoreAssessment(falls, answers).score);
  });

  it('keeps the built-in words where nothing was changed', () => {
    expect(applyAssessmentWording(falls, wording).questions[1]).toBe(falls.questions[1]);
    expect(applyAssessmentWording(falls, null)).toBe(falls);
  });

  it('refuses changing how many answers a question has', () => {
    expect(assessmentWordingProblems(falls, { questions: { history: { options: ['Never', 'Once'] } } })[0]).toMatch(/must keep its 3 answers/);
  });

  it('refuses unknown questions, blank or repeated answers, and free-form tools', () => {
    expect(assessmentWordingProblems(falls, { questions: { nope: { label: 'x y' } } })[0]).toMatch(/no question/);
    expect(assessmentWordingProblems(falls, { questions: { history: { options: ['A', 'A', 'B'] } } })[0]).toMatch(/different/);
    expect(assessmentWordingProblems(falls, { questions: { history: { options: ['A', ' ', 'B'] } } })[0]).toMatch(/1 to/);
    expect(assessmentWordingProblems(ASSESSMENT_DEFINITIONS.OTHER, {})[0]).toMatch(/no questions/);
  });

  it('accepts sensible wording', () => {
    expect(assessmentWordingProblems(falls, wording)).toEqual([]);
  });

  it('drops anything that matches the built-in words', () => {
    expect(trimAssessmentWording(falls, { questions: { history: { label: falls.questions[0].label, options: falls.questions[0].options.map((o) => o.label) } } })).toBeNull();
    expect(trimAssessmentWording(falls, wording)).toEqual({ questions: { history: { label: 'Falls in the past year', options: ['Never', 'Once', 'Twice or more'] } } });
  });
});
