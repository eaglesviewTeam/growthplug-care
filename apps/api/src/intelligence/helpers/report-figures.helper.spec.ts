import type { DashboardOverview, RequestUser } from '@growthplug-care/shared-types';
import { MANAGEMENT_REPORT_DEFINITIONS } from '../constants/report.constants';
import { allowedNumbers, mergeNarrative, ungroundedNumbers, validateNarrative } from './report-narrative.helper';
import { buildReportSections, canRunReport, holdsAnywhere, reportDefinition, templateSummary } from './report-figures.helper';
import type { PeriodActivity } from '../interfaces/report.interfaces';

const emptyOverview = {
  generatedAt: '2026-03-01T00:00:00Z', scope: { label: 'All care homes', careHomeCount: 3 }, compliance: null, audits: null, actions: null, incidents: null, safeguarding: { open: 4, awaitingAssignment: 1, referralsPending: 1, reviewsDue: 0 },
  risks: null, complaints: null, policies: null, workforce: null, tasks: { open: 0, dueToday: 0, overdue: 0 }, upcomingReviews: [], recentActivity: [], homes: [], me: { id: 'u', displayName: 'U' },
} as unknown as DashboardOverview;
const noActivity: PeriodActivity = { incidentsReported: null, complaintsReceived: null, actionsRaised: null, actionsClosed: null, auditsApproved: null };

const overview: DashboardOverview = {
  ...emptyOverview,
  compliance: { score: 82, applicable: 40, breakdown: { COMPLIANT: 33, PARTIALLY_COMPLIANT: 3, NON_COMPLIANT: 2, NOT_ASSESSED: 2 } as never, overdueReviews: 4, awaitingApproval: 1 },
  actions: { open: 12, dueToday: 1, overdue: 5, awaitingVerification: 2, completed: 30, highPriority: 3 },
  incidents: { open: 6, awaitingTriage: 1, critical: 1, awaitingReview: 2, overdueActions: 1 },
  homes: [{ careHomeId: 'a', careHomeName: 'Oakfield', regionName: null, score: 90, applicable: 20, overdueReviews: 0 }, { careHomeId: 'b', careHomeName: 'Elm Grove', regionName: null, score: 70, applicable: 20, overdueReviews: 4 }],
};

describe('buildReportSections', () => {
  const monthly = reportDefinition('monthly-management') as (typeof MANAGEMENT_REPORT_DEFINITIONS)[number];

  it('leaves out sections the person has no figures for, instead of showing zeros', () => {
    const { sections } = buildReportSections(monthly, { overview, activity: noActivity });
    expect(sections.map((section) => section.heading)).toEqual(['Compliance', 'Corrective actions', 'Incidents']);
  });

  it('never includes safeguarding, even when the dashboard holds its counts', () => {
    const { sections } = buildReportSections(monthly, { overview, activity: noActivity });
    expect(JSON.stringify(sections).toLowerCase()).not.toContain('safeguarding');
    expect(MANAGEMENT_REPORT_DEFINITIONS.flatMap((definition) => definition.sections as string[])).not.toContain('safeguarding');
  });

  it('adds one reference link per section and only compares homes when there are two or more', () => {
    const group = reportDefinition('group-overview') as (typeof MANAGEMENT_REPORT_DEFINITIONS)[number];
    const built = buildReportSections(group, { overview, activity: noActivity });
    expect(built.sections.find((section) => section.heading === 'Care homes compared')?.body).toMatch(/Elm Grove has the lowest compliance score at 70%/);
    expect(built.references).toHaveLength(built.sections.length);
    const single = buildReportSections(group, { overview: { ...overview, homes: [overview.homes[0]] }, activity: noActivity });
    expect(single.sections.map((section) => section.heading)).not.toContain('Care homes compared');
  });

  it('summarises only what the figures show needs attention', () => {
    const { sections } = buildReportSections(monthly, { overview, activity: noActivity });
    expect(templateSummary(sections, 'All care homes')).toBe('For All care homes, the main things needing attention are 5 overdue corrective actions, 1 critical incidents, 4 overdue compliance reviews.');
    expect(templateSummary([], 'Oakfield')).toMatch(/nothing to report/);
  });
});

describe('who may run which report', () => {
  const user = (organisation: string[], homes: Record<string, string[]> = {}) => ({ access: { organisation, homes, allHomeIds: [] } }) as unknown as Pick<RequestUser, 'access'>;

  it('offers a report when the person holds a matching permission anywhere', () => {
    expect(holdsAnywhere(user([], { h1: ['incident:view'] }), 'incident:view')).toBe(true);
    expect(canRunReport(user([], { h1: ['incident:view'] }), reportDefinition('incident-and-risk') as never)).toBe(true);
    expect(canRunReport(user(['audit:view']), reportDefinition('workforce-and-training') as never)).toBe(false);
  });
});

describe('narrative grounding', () => {
  const { sections } = buildReportSections(reportDefinition('monthly-management') as never, { overview, activity: noActivity });
  const allowed = allowedNumbers(sections);

  it('flags numbers that no figure supports', () => {
    expect(ungroundedNumbers('The score is 82% with 5 overdue actions.', allowed)).toEqual([]);
    expect(ungroundedNumbers('The score is 91% and rising.', allowed)).toEqual(['91']);
  });

  it('keeps template wording for a section whose model text invents a number, and uses the rest', () => {
    const answer = validateNarrative({ summary: 'Overdue actions are the first thing to fix: 5 are late.', sections: [{ heading: 'Compliance', body: 'Compliance is 99% so all is well.' }, { heading: 'Incidents', body: 'There are 6 open incidents, 1 critical.' }] });
    const merged = mergeNarrative(sections.filter((section) => section.heading !== 'Summary'), 'Template summary', answer);
    expect(merged.usedModel).toBe(true);
    expect(merged.sections[0]).toMatchObject({ heading: 'Summary', body: 'Overdue actions are the first thing to fix: 5 are late.' });
    expect(merged.sections.find((section) => section.heading === 'Compliance')?.body).toMatch(/compliance score is 82%/);
    expect(merged.sections.find((section) => section.heading === 'Incidents')?.body).toBe('There are 6 open incidents, 1 critical.');
  });

  it('falls back entirely to the template without a usable model answer', () => {
    const merged = mergeNarrative(sections, 'Template summary', validateNarrative({ nope: true }));
    expect(merged.usedModel).toBe(false);
    expect(merged.sections[0].body).toBe('Template summary');
  });
});
