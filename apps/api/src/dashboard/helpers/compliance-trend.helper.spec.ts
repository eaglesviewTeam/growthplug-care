import { reconstructComplianceTrend } from './compliance-trend.helper';
import { monthWindows } from './month.helper';

const windows = monthWindows(new Date('2026-03-01T00:00:00Z'), new Date('2026-05-31T23:59:59Z'));
const assignment = (id: string, createdAt: string, currentStatus: 'COMPLIANT' | 'NON_COMPLIANT' | 'NOT_APPLICABLE' = 'COMPLIANT') => ({ id, careHomeId: 'h', createdAt: new Date(createdAt), currentStatus });

describe('reconstructComplianceTrend', () => {
  it('counts unreviewed requirements against the score', () => {
    expect(reconstructComplianceTrend([assignment('a', '2026-01-01'), assignment('b', '2026-01-01')], [], windows)).toEqual([0, 0, 0]);
  });
  it('replays approved reviews by month end', () => {
    const trend = reconstructComplianceTrend(
      [assignment('a', '2026-01-01'), assignment('b', '2026-01-01')],
      [
        { assignmentId: 'a', approvedAt: new Date('2026-03-10'), newStatus: 'COMPLIANT' },
        { assignmentId: 'b', approvedAt: new Date('2026-04-12'), newStatus: 'COMPLIANT' },
        { assignmentId: 'a', approvedAt: new Date('2026-05-02'), newStatus: 'NON_COMPLIANT' },
      ],
      windows,
    );
    expect(trend).toEqual([50, 100, 50]);
  });
  it('ignores a requirement before it existed and requirements that are not applicable', () => {
    const trend = reconstructComplianceTrend(
      [assignment('a', '2026-01-01'), assignment('late', '2026-05-05'), assignment('na', '2026-01-01', 'NOT_APPLICABLE')],
      [{ assignmentId: 'a', approvedAt: new Date('2026-03-01'), newStatus: 'COMPLIANT' }, { assignmentId: 'late', approvedAt: new Date('2026-05-06'), newStatus: 'COMPLIANT' }],
      windows,
    );
    expect(trend).toEqual([100, 100, 100]);
  });
  it('is null for months with nothing applicable', () => {
    expect(reconstructComplianceTrend([assignment('a', '2026-04-10')], [], windows)).toEqual([null, 0, 0]);
  });
  it('does not count approvals dated after the month end', () => {
    expect(reconstructComplianceTrend([assignment('a', '2026-01-01')], [{ assignmentId: 'a', approvedAt: new Date('2026-04-01T00:00:00Z'), newStatus: 'COMPLIANT' }], windows)).toEqual([0, 100, 100]);
  });
});
