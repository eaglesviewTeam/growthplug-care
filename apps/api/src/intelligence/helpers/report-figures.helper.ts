import type { DashboardOverview, ManagementReportFigure, ManagementReportReference, ManagementReportSection, PermissionKey, RequestUser } from '@growthplug-care/shared-types';
import { homeScopeFor } from '@growthplug-care/shared-types';
import { MANAGEMENT_REPORT_DEFINITIONS, SECTION_HEADINGS, SECTION_LINKS, SUMMARY_HEADING, type ManagementReportDefinition, type ReportSectionKey } from '../constants/report.constants';
import type { BuiltReport, PeriodActivity, ReportFigureSource } from '../interfaces/report.interfaces';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const figure = (label: string, value: number | string, link?: string): ManagementReportFigure => ({ label, value, ...(link ? { link } : {}) });

export function reportDefinition(key: string): ManagementReportDefinition | undefined {
  return MANAGEMENT_REPORT_DEFINITIONS.find((definition) => definition.key === key);
}

/** True when the person holds the permission in at least one care home, or organisation-wide. */
export function holdsAnywhere(user: Pick<RequestUser, 'access'>, key: PermissionKey): boolean {
  return user.access.organisation.includes(key) || homeScopeFor(user.access, key).homeIds.length > 0;
}

export function canRunReport(user: Pick<RequestUser, 'access'>, definition: ManagementReportDefinition): boolean {
  return definition.anyOf.some((key) => holdsAnywhere(user, key));
}

type SectionBuilder = (source: ReportFigureSource) => { body: string; figures: ManagementReportFigure[] } | null;

const BUILDERS: Record<ReportSectionKey, SectionBuilder> = {
  compliance: ({ overview }) => {
    const compliance = overview.compliance;
    if (!compliance) return null;
    const attention = compliance.breakdown.NON_COMPLIANT + compliance.breakdown.PARTIALLY_COMPLIANT;
    return {
      body: `The compliance score is ${compliance.score}% across ${plural(compliance.applicable, 'applicable requirement')}. ${attention} need attention, ${compliance.breakdown.NOT_ASSESSED} have not been assessed, ${compliance.overdueReviews} reviews are overdue and ${compliance.awaitingApproval} are waiting for approval.`,
      figures: [
        figure('Compliance score (%)', compliance.score, '/compliance/'),
        figure('Applicable requirements', compliance.applicable),
        figure('Need attention', attention, '/compliance/?status=NON_COMPLIANT'),
        figure('Not assessed', compliance.breakdown.NOT_ASSESSED, '/compliance/?status=NOT_ASSESSED'),
        figure('Overdue reviews', compliance.overdueReviews, '/compliance/?overdue=true'),
        figure('Waiting for approval', compliance.awaitingApproval, '/compliance/?awaitingApproval=true'),
      ],
    };
  },
  audits: ({ overview }) => {
    const audits = overview.audits;
    if (!audits) return null;
    return {
      body: `${audits.overdue} audits are overdue and ${audits.awaitingReview} are waiting for review. ${audits.scheduled} are scheduled, ${audits.inProgress} are in progress, ${audits.failed} failed and ${audits.openFindings} findings are open.`,
      figures: [
        figure('Overdue audits', audits.overdue, '/audits/?overdue=true'),
        figure('Waiting for review', audits.awaitingReview, '/audits/?status=SUBMITTED'),
        figure('Scheduled', audits.scheduled),
        figure('In progress', audits.inProgress),
        figure('Failed', audits.failed),
        figure('Open findings', audits.openFindings),
      ],
    };
  },
  actions: ({ overview }) => {
    const actions = overview.actions;
    if (!actions) return null;
    return {
      body: `${actions.open} corrective actions are open, ${actions.overdue} of them overdue and ${actions.highPriority} high priority. ${actions.awaitingVerification} are waiting for verification.`,
      figures: [
        figure('Open actions', actions.open, '/actions/?open=true'),
        figure('Overdue actions', actions.overdue, '/actions/?overdue=true'),
        figure('High priority', actions.highPriority),
        figure('Waiting for verification', actions.awaitingVerification, '/actions/?status=SUBMITTED'),
        figure('Completed', actions.completed),
      ],
    };
  },
  incidents: ({ overview }) => {
    const incidents = overview.incidents;
    if (!incidents) return null;
    return {
      body: `${incidents.open} incidents are open, including ${incidents.critical} critical. ${incidents.awaitingTriage} are waiting for triage, ${incidents.awaitingReview} are waiting for review and ${incidents.overdueActions} incident actions are overdue.`,
      figures: [
        figure('Open incidents', incidents.open, '/incidents/'),
        figure('Critical', incidents.critical),
        figure('Waiting for triage', incidents.awaitingTriage),
        figure('Waiting for review', incidents.awaitingReview),
        figure('Overdue incident actions', incidents.overdueActions),
      ],
    };
  },
  risks: ({ overview }) => {
    const risks = overview.risks;
    if (!risks) return null;
    const average = risks.averageResidual === null ? 'not available' : String(risks.averageResidual);
    return {
      body: `${risks.open} risks are open: ${risks.critical} critical and ${risks.high} high. ${risks.reviewsOverdue} reviews are overdue. The average residual score is ${average}.`,
      figures: [
        figure('Open risks', risks.open, '/risks/'),
        figure('Critical', risks.critical),
        figure('High', risks.high),
        figure('Reviews overdue', risks.reviewsOverdue),
        ...(risks.averageResidual === null ? [] : [figure('Average residual score', risks.averageResidual)]),
      ],
    };
  },
  complaints: ({ overview }) => {
    const complaints = overview.complaints;
    if (!complaints) return null;
    return {
      body: `${complaints.open} complaints are open. ${complaints.overdue} are overdue, ${complaints.dueSoon} are due soon and ${complaints.unacknowledged} have not been acknowledged. ${complaints.reopened} have been reopened.`,
      figures: [
        figure('Open complaints', complaints.open, '/complaints/'),
        figure('Overdue', complaints.overdue),
        figure('Due soon', complaints.dueSoon),
        figure('Not acknowledged', complaints.unacknowledged),
        figure('Reopened', complaints.reopened),
      ],
    };
  },
  policies: ({ overview }) => {
    const policies = overview.policies;
    if (!policies) return null;
    return {
      body: `${policies.completionPercent}% of policy acknowledgements are complete: ${policies.acknowledged} of ${policies.total}. ${policies.outstanding} are outstanding, ${policies.overdue} of them overdue.`,
      figures: [
        figure('Acknowledged (%)', policies.completionPercent, '/documents/acknowledgements/'),
        figure('Total acknowledgements', policies.total),
        figure('Outstanding', policies.outstanding),
        figure('Overdue', policies.overdue),
      ],
    };
  },
  workforce: ({ overview }) => {
    const workforce = overview.workforce;
    if (!workforce) return null;
    return {
      body: `${workforce.compliancePercent}% of required training is in date across ${plural(workforce.peopleCount, 'person')}. ${workforce.expired} courses have expired, ${workforce.expiring} are expiring soon and ${workforce.missing} are missing. ${workforce.peopleOutstanding} people have something outstanding.`,
      figures: [
        figure('Training in date (%)', workforce.compliancePercent, '/workforce/outstanding/'),
        figure('People', workforce.peopleCount),
        figure('Expired', workforce.expired),
        figure('Expiring soon', workforce.expiring),
        figure('Missing', workforce.missing),
        figure('People with something outstanding', workforce.peopleOutstanding),
      ],
    };
  },
  homes: ({ overview }) => {
    if (overview.homes.length < 2) return null;
    const ranked = [...overview.homes].sort((left, right) => left.score - right.score);
    return {
      body: `${overview.homes.length} care homes are compared. ${ranked[0].careHomeName} has the lowest compliance score at ${ranked[0].score}%, and ${ranked[ranked.length - 1].careHomeName} the highest at ${ranked[ranked.length - 1].score}%.`,
      figures: ranked.map((home) => figure(`${home.careHomeName} (compliance %)`, home.score, '/overview/group/')),
    };
  },
  activity: ({ activity }) => activityBuilder(activity),
};

function activityBuilder(activity: PeriodActivity): { body: string; figures: ManagementReportFigure[] } | null {
  const entries: Array<[string, number | null]> = [
    ['Incidents reported', activity.incidentsReported],
    ['Complaints received', activity.complaintsReceived],
    ['Corrective actions raised', activity.actionsRaised],
    ['Corrective actions closed', activity.actionsClosed],
    ['Audits approved', activity.auditsApproved],
  ];
  const present = entries.filter((entry): entry is [string, number] => entry[1] !== null);
  if (!present.length) return null;
  return { body: `In this period: ${present.map(([label, value]) => `${label.toLowerCase()} ${value}`).join(', ')}.`, figures: present.map(([label, value]) => figure(label, value)) };
}

/** What most needs attention, worded from the figures only. */
export function templateSummary(sections: ManagementReportSection[], scopeLabel: string): string {
  const value = (heading: string, label: string) => Number(sections.find((section) => section.heading === heading)?.figures.find((entry) => entry.label === label)?.value ?? 0);
  const attention: string[] = [];
  const add = (count: number, text: string) => { if (count > 0) attention.push(`${count} ${text}`); };
  add(value(SECTION_HEADINGS.actions, 'Overdue actions'), 'overdue corrective actions');
  add(value(SECTION_HEADINGS.audits, 'Overdue audits'), 'overdue audits');
  add(value(SECTION_HEADINGS.incidents, 'Critical'), 'critical incidents');
  add(value(SECTION_HEADINGS.risks, 'Critical'), 'critical risks');
  add(value(SECTION_HEADINGS.complaints, 'Overdue'), 'overdue complaints');
  add(value(SECTION_HEADINGS.compliance, 'Overdue reviews'), 'overdue compliance reviews');
  add(value(SECTION_HEADINGS.workforce, 'Expired'), 'expired training courses');
  if (!sections.length) return `There is nothing to report for ${scopeLabel} with the access you have.`;
  return attention.length ? `For ${scopeLabel}, the main things needing attention are ${attention.join(', ')}.` : `For ${scopeLabel}, nothing is flagged as overdue or critical in the figures below.`;
}

/**
 * The sections of a report. A section appears only when the person's dashboard figures for it exist,
 * which is already limited to the homes and modules they may see; the rest are left out, not shown as zero.
 */
export function buildReportSections(definition: ManagementReportDefinition, source: ReportFigureSource): BuiltReport {
  const sections: ManagementReportSection[] = [];
  const references: ManagementReportReference[] = [];
  for (const key of definition.sections) {
    const built = BUILDERS[key](source);
    if (!built) continue;
    sections.push({ heading: SECTION_HEADINGS[key], body: built.body, figures: built.figures });
    references.push({ label: `${SECTION_HEADINGS[key]} records`, link: SECTION_LINKS[key] });
  }
  return { sections, references };
}

export type { DashboardOverview };
export { SUMMARY_HEADING };
