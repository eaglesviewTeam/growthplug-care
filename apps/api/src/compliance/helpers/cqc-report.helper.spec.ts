import type { CqcOverview, CqcOverviewRegulation, CqcPerformanceResult } from '@growthplug-care/shared-types';
import { renderCqcReport, sortRegulations } from './cqc-report.helper';

const regulation = (reference: string): CqcOverviewRegulation => ({ id: reference, reference, title: 'Title', requirements: 0, compliant: 0, partlyCompliant: 0, nonCompliant: 0, notAssessed: 0, position: 'NOT_ASSESSED' });

describe('sortRegulations', () => {
  it('puts regulations in number order, with lettered ones after their number', () => {
    const sorted = sortRegulations(['Regulation 20A', 'Regulation 10', 'Regulation 9A', 'Regulation 20', 'Regulation 9'].map(regulation));
    expect(sorted.map((entry) => entry.reference)).toEqual(['Regulation 9', 'Regulation 9A', 'Regulation 10', 'Regulation 20', 'Regulation 20A']);
  });
});

describe('renderCqcReport', () => {
  it('renders a PDF when nothing has been inspected yet', async () => {
    const overview = {
      latestApproved: null,
      assessments: { total: 0, byStatus: { DRAFT: 0, IN_PROGRESS: 0, PENDING_REVIEW: 0, PENDING_APPROVAL: 0, APPROVED: 0, RETURNED: 0 }, completionPercent: null },
      frameworkPerformance: [],
      regulatory: [regulation('Regulation 12')],
      latestOfficial: null,
      improvementActions: { open: 0, overdue: 0, serious: 0 },
      overdue: { evidence: 0, reviews: 0 },
      lastAssessmentAt: null,
    } as CqcOverview;
    const indicative: CqcPerformanceResult = { overall: null, overallReason: '', domains: [], mappedRequirements: 0 };
    const pdf = await renderCqcReport({ organisationName: 'Test organisation', scopeName: 'All care homes', generatedAt: new Date('2026-12-08'), overview, indicative });
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  });
});
