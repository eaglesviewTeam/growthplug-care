import { aggregateRegions, buildComparisonRow, rankRows, underperformanceReasons } from './performance.helper';
import type { HomeFigures } from '../interfaces/group-dashboard.interface';

const home = (overrides: Partial<HomeFigures> = {}): HomeFigures => ({
  id: 'home-1', name: 'Oakfield', regionId: 'r1', regionName: 'South East',
  complianceCompliant: 9, complianceApplicable: 10, overdueActions: 0, openIncidents: 0, highAndCriticalRisks: 0, openComplaints: 0,
  trainingRequired: 10, trainingInDate: 10, hasWorkforce: true, acknowledgementsTotal: 10, acknowledgementsDone: 10, hasPolicies: true, hasCompliance: true,
  ...overrides,
});

describe('underperformanceReasons', () => {
  it('flags nothing for a healthy home', () => {
    expect(underperformanceReasons({ complianceScore: 90, overdueActions: 0, trainingCompliance: 95, acknowledgementCompletion: 100 })).toEqual([]);
  });
  it('flags each broken rule once, in order', () => {
    const codes = underperformanceReasons({ complianceScore: 62, overdueActions: 4, trainingCompliance: 79, acknowledgementCompletion: 50 }).map((reason) => reason.code);
    expect(codes).toEqual(['LOW_COMPLIANCE', 'OVERDUE_ACTIONS', 'LOW_TRAINING', 'LOW_ACKNOWLEDGEMENT']);
  });
  it('treats the limits as inclusive of the acceptable value', () => {
    expect(underperformanceReasons({ complianceScore: 70, overdueActions: 3, trainingCompliance: 80, acknowledgementCompletion: 70 })).toEqual([]);
  });
  it('never flags a figure that is hidden', () => {
    expect(underperformanceReasons({ complianceScore: null, overdueActions: null, trainingCompliance: null, acknowledgementCompletion: null })).toEqual([]);
  });
  it('explains the reason in plain words', () => {
    expect(underperformanceReasons({ complianceScore: 62, overdueActions: 0, trainingCompliance: 100, acknowledgementCompletion: 100 })[0].message).toMatch(/62%.*70%/);
  });
});

describe('buildComparisonRow', () => {
  it('computes percentages and the flag', () => {
    const row = buildComparisonRow(home({ complianceCompliant: 6, complianceApplicable: 10, trainingInDate: 5 }));
    expect(row.complianceScore).toBe(60);
    expect(row.trainingCompliance).toBe(50);
    expect(row.isUnderperforming).toBe(true);
  });
  it('shows 100 when nothing is required but hides figures the person cannot see', () => {
    const row = buildComparisonRow(home({ trainingRequired: 0, trainingInDate: 0, hasPolicies: false, hasCompliance: false }));
    expect(row.trainingCompliance).toBe(100);
    expect(row.acknowledgementCompletion).toBeNull();
    expect(row.complianceScore).toBeNull();
  });
});

describe('rankRows', () => {
  it('puts the highest compliance first, then fewest overdue actions, then name', () => {
    const ranked = rankRows([
      { name: 'Birch', complianceScore: 80, overdueActions: 2 },
      { name: 'Alder', complianceScore: 80, overdueActions: 2 },
      { name: 'Cedar', complianceScore: 80, overdueActions: 0 },
      { name: 'Elm', complianceScore: 95, overdueActions: 9 },
      { name: 'Hidden', complianceScore: null, overdueActions: null },
    ]);
    expect(ranked.map((row) => `${row.rank}:${row.name}`)).toEqual(['1:Elm', '2:Cedar', '3:Alder', '4:Birch', '5:Hidden']);
  });
});

describe('aggregateRegions', () => {
  it('weights percentages by what they measure instead of averaging homes', () => {
    const [region] = aggregateRegions([
      home({ id: 'a', complianceCompliant: 1, complianceApplicable: 2, overdueActions: 1 }),
      home({ id: 'b', complianceCompliant: 9, complianceApplicable: 18, overdueActions: 2 }),
    ]);
    expect(region.complianceScore).toBe(50);
    expect(region.overdueActions).toBe(3);
    expect(region.homeCount).toBe(2);
  });
  it('groups homes without a region together', () => {
    const rows = aggregateRegions([home({ id: 'a', regionId: null, regionName: null }), home({ id: 'b', regionId: null, regionName: null }), home({ id: 'c' })]);
    expect(rows.map((row) => row.name).sort()).toEqual(['No region', 'South East']);
  });
  it('keeps a hidden figure hidden', () => {
    const [region] = aggregateRegions([home({ overdueActions: null, openIncidents: null })]);
    expect(region.overdueActions).toBeNull();
    expect(region.openIncidents).toBeNull();
  });
});
