import type { GroupComparisonRow, UnderperformanceReason } from '@growthplug-care/shared-types';
import { UNDERPERFORMANCE_THRESHOLDS as LIMITS } from '../constants/dashboard.constants';
import type { HomeFigures } from '../interfaces/group-dashboard.interface';

const percent = (done: number, total: number): number | null => (total > 0 ? Math.round((done / total) * 100) : null);

type Measured = Pick<GroupComparisonRow, 'complianceScore' | 'overdueActions' | 'trainingCompliance' | 'acknowledgementCompletion'>;

/** The rules that flag a home or region, in the order they are shown. A missing figure never breaks a rule. */
export function underperformanceReasons(row: Measured): UnderperformanceReason[] {
  const reasons: UnderperformanceReason[] = [];
  if (row.complianceScore !== null && row.complianceScore < LIMITS.minimumComplianceScore) {
    reasons.push({ code: 'LOW_COMPLIANCE', message: `Compliance is ${row.complianceScore}%, below the ${LIMITS.minimumComplianceScore}% expected.` });
  }
  if (row.overdueActions !== null && row.overdueActions > LIMITS.maximumOverdueActions) {
    reasons.push({ code: 'OVERDUE_ACTIONS', message: `${row.overdueActions} actions are overdue; more than ${LIMITS.maximumOverdueActions} needs attention.` });
  }
  if (row.trainingCompliance !== null && row.trainingCompliance < LIMITS.minimumTrainingCompliance) {
    reasons.push({ code: 'LOW_TRAINING', message: `Training is ${row.trainingCompliance}% in date, below the ${LIMITS.minimumTrainingCompliance}% expected.` });
  }
  if (row.acknowledgementCompletion !== null && row.acknowledgementCompletion < LIMITS.minimumAcknowledgementCompletion) {
    reasons.push({ code: 'LOW_ACKNOWLEDGEMENT', message: `${row.acknowledgementCompletion}% of policies are acknowledged, below the ${LIMITS.minimumAcknowledgementCompletion}% expected.` });
  }
  return reasons;
}

/**
 * Orders rows best first: higher compliance, then fewer overdue actions, then name.
 * A row with no compliance score ranks after those with one. Ties in both measures share no rank; order is by name.
 */
export function rankRows<Row extends { name: string; complianceScore: number | null; overdueActions: number | null }>(rows: Row[]): Array<Row & { rank: number }> {
  const sorted = [...rows].sort((first, second) => {
    const firstScore = first.complianceScore ?? -1;
    const secondScore = second.complianceScore ?? -1;
    if (firstScore !== secondScore) return secondScore - firstScore;
    const firstOverdue = first.overdueActions ?? 0;
    const secondOverdue = second.overdueActions ?? 0;
    if (firstOverdue !== secondOverdue) return firstOverdue - secondOverdue;
    return first.name.localeCompare(second.name);
  });
  return sorted.map((row, index) => ({ ...row, rank: index + 1 }));
}

/** Turns raw figures into a comparison row with percentages, reasons and the underperforming flag (rank is set later). */
export function buildComparisonRow(figures: HomeFigures, homeCount = 1): Omit<GroupComparisonRow, 'rank'> {
  const measured: Measured = {
    complianceScore: figures.hasCompliance ? percent(figures.complianceCompliant, figures.complianceApplicable) : null,
    overdueActions: figures.overdueActions,
    trainingCompliance: figures.hasWorkforce ? (figures.trainingRequired > 0 ? percent(figures.trainingInDate, figures.trainingRequired) : 100) : null,
    acknowledgementCompletion: figures.hasPolicies ? (figures.acknowledgementsTotal > 0 ? percent(figures.acknowledgementsDone, figures.acknowledgementsTotal) : 100) : null,
  };
  const reasons = underperformanceReasons(measured);
  return {
    id: figures.id,
    name: figures.name,
    regionId: figures.regionId,
    regionName: figures.regionName,
    homeCount,
    ...measured,
    complianceCompliant: figures.complianceCompliant,
    complianceApplicable: figures.complianceApplicable,
    openIncidents: figures.openIncidents,
    highAndCriticalRisks: figures.highAndCriticalRisks,
    openComplaints: figures.openComplaints,
    trainingRequired: figures.trainingRequired,
    trainingInDate: figures.trainingInDate,
    acknowledgementsTotal: figures.acknowledgementsTotal,
    acknowledgementsDone: figures.acknowledgementsDone,
    isUnderperforming: reasons.length > 0,
    underperformanceReasons: reasons,
  };
}

const sumNullable = (values: Array<number | null>): number | null => (values.every((value) => value === null) ? null : values.reduce<number>((total, value) => total + (value ?? 0), 0));

/** Combines the homes of each region. Percentages are weighted by what they measure, not averaged. */
export function aggregateRegions(homes: HomeFigures[]): Array<Omit<GroupComparisonRow, 'rank'>> {
  const groups = new Map<string, HomeFigures[]>();
  for (const home of homes) {
    const key = home.regionId ?? 'none';
    groups.set(key, [...(groups.get(key) ?? []), home]);
  }
  return [...groups.entries()].map(([key, members]) => {
    const first = members[0];
    const combined: HomeFigures = {
      id: key,
      name: first.regionName ?? 'No region',
      regionId: first.regionId,
      regionName: first.regionName,
      complianceCompliant: members.reduce((total, member) => total + member.complianceCompliant, 0),
      complianceApplicable: members.reduce((total, member) => total + member.complianceApplicable, 0),
      overdueActions: sumNullable(members.map((member) => member.overdueActions)),
      openIncidents: sumNullable(members.map((member) => member.openIncidents)),
      highAndCriticalRisks: sumNullable(members.map((member) => member.highAndCriticalRisks)),
      openComplaints: sumNullable(members.map((member) => member.openComplaints)),
      trainingRequired: members.reduce((total, member) => total + member.trainingRequired, 0),
      trainingInDate: members.reduce((total, member) => total + member.trainingInDate, 0),
      hasWorkforce: members.some((member) => member.hasWorkforce),
      acknowledgementsTotal: members.reduce((total, member) => total + member.acknowledgementsTotal, 0),
      acknowledgementsDone: members.reduce((total, member) => total + member.acknowledgementsDone, 0),
      hasPolicies: members.some((member) => member.hasPolicies),
      hasCompliance: members.some((member) => member.hasCompliance),
    };
    return buildComparisonRow(combined, members.length);
  });
}
