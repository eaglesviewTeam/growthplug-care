import { canMoveRegulatoryStatus, describeImpact, matchRequirements, parseCsv, parseRegulatoryImport, validateRegulatoryAssistance, type ImpactRequirement } from './regulatory-impact.helper';

const requirements: ImpactRequirement[] = [
  { id: 'r1', reference: 'COMP-1', title: 'Medication administration and storage', description: 'Controlled drugs are stored securely', categoryName: 'Medication', sourceReference: 'Regulation 12', assignmentCount: 3 },
  { id: 'r2', reference: 'COMP-2', title: 'Fire evacuation drills', description: null, categoryName: 'Fire safety', sourceReference: null, assignmentCount: 2 },
  { id: 'r3', reference: 'COMP-3', title: 'Staff recruitment checks', description: null, categoryName: 'Workforce', sourceReference: 'Regulation 19', assignmentCount: 1 },
];

describe('matchRequirements', () => {
  it('finds requirements that share their words with the update, best first', () => {
    const matches = matchRequirements({ title: 'New guidance on medication storage', summary: 'Providers must review how controlled drugs and medication are stored.' }, requirements);
    expect(matches[0].requirementId).toBe('r1');
    expect(matches.find((match) => match.requirementId === 'r2')).toBeUndefined();
    expect(matches[0].matchedTerms).toContain('medication');
  });

  it('boosts a requirement whose source reference is quoted', () => {
    const matches = matchRequirements({ title: 'Changes to Regulation 19 recruitment checks', summary: 'Fit and proper persons checks are tightened.' }, requirements);
    expect(matches[0].requirementId).toBe('r3');
    expect(matches[0].matchedTerms).toContain('source reference');
    expect(matches[0].score).toBeLessThanOrEqual(1);
  });

  it('returns nothing for an unrelated update', () => {
    expect(matchRequirements({ title: 'Garden waste collection', summary: 'Bins move to Thursdays.' }, requirements)).toEqual([]);
  });

  it('describes the impact in plain words', () => {
    expect(describeImpact({ title: 'X', summary: '' }, 0, 0)).toMatch(/No existing requirements/);
    expect(describeImpact({ title: 'X', summary: '' }, 2, 5)).toMatch(/2 requirements may be affected, assigned to 5 care homes/);
  });
});

describe('assistance and import parsing', () => {
  it('keeps only offered references from the model', () => {
    const result = validateRegulatoryAssistance({ summary: 'Short summary', requirementReferences: ['COMP-1', 'COMP-99', 7] }, ['COMP-1', 'COMP-2']);
    expect(result).toEqual({ summary: 'Short summary', requirementReferences: ['COMP-1'] });
    expect(validateRegulatoryAssistance({ summary: '' }, [])).toBeNull();
  });

  it('parses CSV with quoted commas and line breaks', () => {
    expect(parseCsv('a,b\n"x, y","line\none"\n')).toEqual([['a', 'b'], ['x, y', 'line\none']]);
  });

  it('imports valid CSV rows and reports bad ones by row', () => {
    const csv = 'Title,Source,Summary,Effective date,URL\nNew rule,CQC,Short text,2026-09-01,https://example.org\n,CQC,Missing title,,\nBad date,CQC,Text,01/09/2026,\n';
    const { rows, errors } = parseRegulatoryImport('csv', csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].value).toMatchObject({ title: 'New rule', effectiveDate: '2026-09-01', sourceUrl: 'https://example.org' });
    expect(errors.map((error) => error.row)).toEqual([2, 3]);
  });

  it('rejects invalid JSON and accepts an updates wrapper', () => {
    expect(parseRegulatoryImport('json', '{oops').errors[0].message).toMatch(/not valid JSON/);
    expect(parseRegulatoryImport('json', JSON.stringify({ updates: [{ title: 'A', source: 'B', summary: 'C' }] })).rows).toHaveLength(1);
  });
});

describe('regulatory status moves', () => {
  it('allows the review path and reopening, but not skipping review', () => {
    expect(canMoveRegulatoryStatus('NEW', 'REVIEWED')).toBe(true);
    expect(canMoveRegulatoryStatus('NEW', 'ACTIONED')).toBe(false);
    expect(canMoveRegulatoryStatus('DISMISSED', 'NEW')).toBe(true);
    expect(canMoveRegulatoryStatus('ACTIONED', 'DISMISSED')).toBe(false);
  });
});
