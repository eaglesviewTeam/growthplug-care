import { groupRecurringFindings } from './recurring-findings.helper';
import type { FindingRow } from '../interfaces/group-dashboard.interface';

const finding = (questionId: string, auditId: string, careHomeId: string, severity: FindingRow['severity'], day: string, title = `Question ${questionId}`): FindingRow => ({ questionId, title, auditId, careHomeId, severity, createdAt: new Date(day) });
const names = new Map([['h1', 'Oakfield'], ['h2', 'Elm Grove']]);

describe('groupRecurringFindings', () => {
  it('keeps only questions that failed more than once', () => {
    expect(groupRecurringFindings([finding('q1', 'a1', 'h1', 'LOW', '2026-01-01')], names)).toEqual([]);
  });
  it('counts occurrences, audits and homes, and reports the worst severity and latest wording', () => {
    const [result] = groupRecurringFindings(
      [finding('q1', 'a1', 'h1', 'LOW', '2026-01-01', 'Old wording'), finding('q1', 'a2', 'h2', 'HIGH', '2026-03-01', 'New wording'), finding('q1', 'a2', 'h2', 'MEDIUM', '2026-02-01')],
      names,
    );
    expect(result).toMatchObject({ occurrences: 3, auditCount: 2, highestSeverity: 'HIGH', title: 'New wording', homeNames: ['Elm Grove', 'Oakfield'] });
  });
  it('lists the most frequent first and caps the list', () => {
    const rows: FindingRow[] = [];
    for (let question = 0; question < 14; question++) for (let repeat = 0; repeat < 2 + (question === 5 ? 3 : 0); repeat++) rows.push(finding(`q${question}`, `a${question}-${repeat}`, 'h1', 'LOW', '2026-01-01'));
    const results = groupRecurringFindings(rows, names);
    expect(results).toHaveLength(10);
    expect(results[0].questionId).toBe('q5');
  });
});
