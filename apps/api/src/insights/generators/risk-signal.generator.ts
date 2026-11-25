import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { DAY_MS, SIGNAL_BASELINE_DAYS, SIGNAL_RECENT_DAYS } from '../constants/insight.constants';
import { detectCluster, detectConcentration, detectRepeatedFailure, detectRise, draftRatingFor, severityByCount } from '../helpers/signal-detection.helper';
import type { InsightCandidate } from '../interfaces/insight-candidate.interface';
import { groupBy, reference, startOfToday } from './generator.helpers';

const BASELINE_WINDOW_DAYS = SIGNAL_BASELINE_DAYS - SIGNAL_RECENT_DAYS;

/** Which register category a theme belongs under when someone accepts a proposed risk. */
function riskCategoryForIncident(name: string): string {
  const text = name.toLowerCase();
  if (text.includes('medication')) return 'Medication';
  if (text.includes('fall') || text.includes('injur') || text.includes('accident')) return 'Clinical care';
  if (text.includes('fire')) return 'Fire safety';
  if (text.includes('equipment') || text.includes('environment')) return 'Environment and equipment';
  if (text.includes('behaviour')) return 'Staffing';
  return 'Health and safety';
}

function riskCategoryForComplaint(name: string): string {
  const text = name.toLowerCase();
  if (text.includes('medication')) return 'Medication';
  if (text.includes('safety')) return 'Health and safety';
  if (text.includes('cleanliness')) return 'Infection control';
  if (text.includes('staff')) return 'Staffing';
  if (text.includes('fees')) return 'Financial';
  return 'Reputational';
}

/**
 * Automated risk identification. Each detector reads one module's records, compares the recent window with the usual
 * rate, and proposes a draft risk. Insights state counts, references, homes and categories only: never a person's name
 * or the text of an incident, complaint or safeguarding concern.
 */
@Injectable()
export class RiskSignalGenerator {
  private readonly logger = new Logger(RiskSignalGenerator.name);

  constructor(private readonly prisma: PrismaService) {}

  async generate(organisationId: string): Promise<InsightCandidate[]> {
    const homes = new Map((await this.prisma.careHome.findMany({ where: { organisationId, deletedAt: null }, select: { id: true, name: true } })).map((home) => [home.id, home.name]));
    const detectors = [this.incidents, this.safeguarding, this.auditFailures, this.complaints, this.training, this.maintenance, this.kitchen, this.infectionControl];
    const results: InsightCandidate[] = [];
    for (const detector of detectors) {
      try {
        results.push(...(await detector.call(this, organisationId, homes)));
      } catch (error) {
        // One module's tables being empty, missing or mid-migration must never stop the others.
        this.logger.warn(`Signal detector ${detector.name} failed: ${(error as Error).message}`);
      }
    }
    return results;
  }

  private async incidents(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const now = startOfToday();
    const recentStart = new Date(now.getTime() - SIGNAL_RECENT_DAYS * DAY_MS);
    const rows = await this.prisma.incident.findMany({
      where: { organisationId, deletedAt: null, incidentAt: { gte: new Date(now.getTime() - SIGNAL_BASELINE_DAYS * DAY_MS) } },
      select: { id: true, reference: true, careHomeId: true, categoryId: true, incidentAt: true, category: { select: { name: true } } },
      take: 20000,
    });
    const candidates: InsightCandidate[] = [];
    for (const [key, group] of groupBy(rows, (row) => `${row.careHomeId}:${row.categoryId}`)) {
      const categoryName = group[0].category.name;
      if (categoryName.toLowerCase().includes('safeguard')) continue; // safeguarding is handled as a restricted count
      const recent = group.filter((row) => row.incidentAt >= recentStart);
      const signal = detectCluster({ recent: recent.length, baselineTotal: group.length - recent.length, recentDays: SIGNAL_RECENT_DAYS, baselineDays: BASELINE_WINDOW_DAYS });
      if (!signal.triggered) continue;
      const home = homes.get(group[0].careHomeId) ?? 'this home';
      const rating = draftRatingFor(signal.severity);
      candidates.push({
        kind: 'RISK_SIGNAL',
        sourceKey: `signal:incident-cluster:${key}`,
        careHomeId: group[0].careHomeId,
        title: `More “${categoryName.toLowerCase()}” incidents than usual at ${home}`,
        summary: `${recent.length} in the last ${SIGNAL_RECENT_DAYS} days, against about ${signal.expected} expected from the previous ${BASELINE_WINDOW_DAYS} days.`,
        severity: signal.severity,
        score: signal.ratio,
        recommendation: 'Look at what the recent incidents have in common, then record the theme as a risk with controls and an owner.',
        evidence: {
          requiredPermission: 'incident:view',
          references: recent.slice(0, 5).map((row) => reference('Incident', row.id, row.reference, row.reference, `/incidents/detail/?id=${row.id}`)),
          figures: { recent: recent.length, expected: signal.expected, ratio: signal.ratio },
          draftRisk: { title: `Rising ${categoryName.toLowerCase()} incidents at ${home}`.slice(0, 160), category: riskCategoryForIncident(categoryName), description: `${recent.length} ${categoryName.toLowerCase()} incidents in ${SIGNAL_RECENT_DAYS} days, against about ${signal.expected} expected. Identify the common cause and agree controls.`, ...rating },
        },
      });
    }
    return candidates;
  }

  /** Counts only, and visible only to people who may read safeguarding cases. */
  private async safeguarding(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const now = startOfToday();
    const recentStart = new Date(now.getTime() - SIGNAL_RECENT_DAYS * DAY_MS);
    const rows = await this.prisma.safeguardingCase.findMany({ where: { organisationId, deletedAt: null, raisedAt: { gte: new Date(now.getTime() - SIGNAL_BASELINE_DAYS * DAY_MS) } }, select: { careHomeId: true, raisedAt: true }, take: 20000 });
    const candidates: InsightCandidate[] = [];
    for (const [careHomeId, group] of groupBy(rows, (row) => row.careHomeId)) {
      const recent = group.filter((row) => row.raisedAt >= recentStart).length;
      const signal = detectCluster({ recent, baselineTotal: group.length - recent, recentDays: SIGNAL_RECENT_DAYS, baselineDays: BASELINE_WINDOW_DAYS });
      if (!signal.triggered) continue;
      const home = homes.get(careHomeId) ?? 'this home';
      candidates.push({
        kind: 'RISK_SIGNAL',
        sourceKey: `signal:safeguarding-count:${careHomeId}`,
        careHomeId,
        title: `More safeguarding concerns than usual at ${home}`,
        summary: `${recent} concerns were raised in the last ${SIGNAL_RECENT_DAYS} days, against about ${signal.expected} expected.`,
        severity: signal.severity,
        score: signal.ratio,
        recommendation: 'The safeguarding lead should review the pattern. No case details are shown here.',
        evidence: {
          requiredPermission: 'safeguarding:view',
          references: [],
          figures: { recent, expected: signal.expected },
          draftRisk: { title: `Rising safeguarding concerns at ${home}`.slice(0, 160), category: 'Safeguarding', description: `${recent} concerns raised in ${SIGNAL_RECENT_DAYS} days against about ${signal.expected} expected.`, ...draftRatingFor(signal.severity) },
        },
      });
    }
    return candidates;
  }

  private async auditFailures(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const since = new Date(startOfToday().getTime() - SIGNAL_BASELINE_DAYS * DAY_MS);
    const findings = await this.prisma.auditFinding.findMany({ where: { organisationId, createdAt: { gte: since } }, select: { auditId: true, questionId: true, careHomeId: true }, take: 20000 });
    const candidates: InsightCandidate[] = [];
    for (const [key, group] of groupBy(findings, (row) => `${row.careHomeId}:${row.questionId}`)) {
      const distinctAudits = [...new Set(group.map((row) => row.auditId))];
      const result = detectRepeatedFailure({ failures: group.length, distinctAudits: distinctAudits.length });
      if (!result.triggered) continue;
      const [careHomeId, questionId] = key.split(':');
      const [question, audits] = await Promise.all([
        this.prisma.auditQuestion.findFirst({ where: { id: questionId }, select: { text: true } }),
        this.prisma.audit.findMany({ where: { id: { in: distinctAudits.slice(0, 5) }, organisationId }, select: { id: true, reference: true, title: true } }),
      ]);
      const home = homes.get(careHomeId) ?? 'this home';
      candidates.push({
        kind: 'RISK_SIGNAL',
        sourceKey: `signal:audit-failure:${key}`,
        careHomeId,
        title: `The same audit question keeps failing at ${home}`,
        summary: `“${(question?.text ?? 'An audit question').slice(0, 140)}” failed in ${distinctAudits.length} different audits in the last ${SIGNAL_BASELINE_DAYS} days.`,
        severity: result.severity,
        score: distinctAudits.length,
        recommendation: 'Find out why the same gap keeps reappearing. Fix the cause rather than raising another action for the same finding.',
        evidence: {
          requiredPermission: 'audit:view',
          references: audits.map((audit) => reference('Audit', audit.id, audit.reference, audit.title, `/audits/detail/?id=${audit.id}`)),
          figures: { failures: group.length, audits: distinctAudits.length },
          draftRisk: { title: `Repeated audit failure at ${home}`.slice(0, 160), category: 'Regulatory and compliance', description: `One audit question failed in ${distinctAudits.length} audits over ${SIGNAL_BASELINE_DAYS} days. Identify the root cause and agree lasting controls.`, ...draftRatingFor(result.severity) },
        },
      });
    }
    return candidates;
  }

  private async complaints(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const now = startOfToday();
    const currentStart = new Date(now.getTime() - 30 * DAY_MS);
    const previousStart = new Date(now.getTime() - 60 * DAY_MS);
    const rows = await this.prisma.complaint.findMany({ where: { organisationId, deletedAt: null, receivedAt: { gte: previousStart } }, select: { id: true, reference: true, careHomeId: true, category: true, receivedAt: true }, take: 10000 });
    const candidates: InsightCandidate[] = [];
    for (const [key, group] of groupBy(rows, (row) => `${row.careHomeId}:${row.category}`)) {
      const current = group.filter((row) => row.receivedAt >= currentStart);
      const rise = detectRise({ current: current.length, previous: group.length - current.length });
      if (!rise.triggered) continue;
      const home = homes.get(group[0].careHomeId) ?? 'this home';
      const category = group[0].category;
      candidates.push({
        kind: 'RISK_SIGNAL',
        sourceKey: `signal:complaint-rise:${key}`,
        careHomeId: group[0].careHomeId,
        title: `Complaints about “${category.toLowerCase()}” are rising at ${home}`,
        summary: `${current.length} complaints in the last 30 days, up from ${group.length - current.length} in the 30 days before.`,
        severity: rise.severity,
        score: current.length,
        recommendation: 'Read the complaints together for a common cause and tell the home manager before the next one arrives.',
        evidence: {
          requiredPermission: 'complaint:view',
          references: current.slice(0, 5).map((row) => reference('Complaint', row.id, row.reference, row.reference, `/complaints/detail/?id=${row.id}`)),
          figures: { current: current.length, previous: group.length - current.length },
          draftRisk: { title: `Rising complaints: ${category.toLowerCase()} at ${home}`.slice(0, 160), category: riskCategoryForComplaint(category), description: `${current.length} complaints about ${category.toLowerCase()} in 30 days, up from ${group.length - current.length}.`, ...draftRatingFor(rise.severity) },
        },
      });
    }
    return candidates;
  }

  private async training(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const today = startOfToday();
    const assignments = await this.prisma.userRoleAssignment.findMany({ where: { organisationId, deletedAt: null, scopeType: 'CARE_HOME', careHomeId: { not: null }, user: { accountStatus: 'ACTIVE', deletedAt: null, employmentStatus: 'ACTIVE' } }, select: { userId: true, careHomeId: true } });
    if (!assignments.length) return [];
    const userIds = [...new Set(assignments.map((row) => row.userId))];
    const records = await this.prisma.trainingRecord.findMany({ where: { organisationId, userId: { in: userIds } }, select: { userId: true, courseId: true, completedAt: true, expiresAt: true, course: { select: { isMandatory: true, isActive: true } } }, orderBy: { completedAt: 'desc' } });
    const latest = new Map<string, { userId: string; expiresAt: Date | null; mandatory: boolean }>();
    for (const record of records) {
      if (!record.course.isActive) continue;
      const key = `${record.userId}:${record.courseId}`;
      if (!latest.has(key)) latest.set(key, { userId: record.userId, expiresAt: record.expiresAt, mandatory: record.course.isMandatory });
    }
    const lapsedUsers = new Set([...latest.values()].filter((entry) => entry.mandatory && entry.expiresAt && entry.expiresAt < today).map((entry) => entry.userId));
    const candidates: InsightCandidate[] = [];
    for (const [careHomeId, group] of groupBy(assignments, (row) => row.careHomeId as string)) {
      const people = [...new Set(group.map((row) => row.userId))];
      const affected = people.filter((id) => lapsedUsers.has(id)).length;
      const signal = detectConcentration({ affected, total: people.length });
      if (!signal.triggered) continue;
      const home = homes.get(careHomeId) ?? 'this home';
      candidates.push({
        kind: 'RISK_SIGNAL',
        sourceKey: `signal:training-lapsed:${careHomeId}`,
        careHomeId,
        title: `Many staff at ${home} have training that has run out`,
        summary: `${affected} of ${people.length} staff have at least one mandatory course that has expired.`,
        severity: signal.severity,
        score: Math.round(signal.share * 100),
        recommendation: 'Book the overdue courses now, starting with those that affect resident safety.',
        evidence: {
          requiredPermission: 'workforce:view',
          references: [reference('Workforce', careHomeId, 'Outstanding training', 'Outstanding training', '/workforce/outstanding/')],
          figures: { affected, staff: people.length },
          draftRisk: { title: `Lapsed mandatory training at ${home}`.slice(0, 160), category: 'Staffing', description: `${affected} of ${people.length} staff have expired mandatory training.`, ...draftRatingFor(signal.severity) },
        },
      });
    }
    return candidates;
  }

  private async maintenance(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const today = startOfToday();
    const rows = await this.prisma.workOrder.findMany({
      where: { organisationId, deletedAt: null, status: { notIn: ['COMPLETED', 'VERIFIED', 'CANCELLED'] }, priority: { in: ['HIGH', 'CRITICAL'] }, dueDate: { lt: today } },
      select: { id: true, reference: true, careHomeId: true },
      take: 5000,
    });
    const candidates: InsightCandidate[] = [];
    for (const [careHomeId, group] of groupBy(rows, (row) => row.careHomeId)) {
      const severity = severityByCount(group.length, [2, 4, 8]);
      if (!severity) continue;
      const home = homes.get(careHomeId) ?? 'this home';
      candidates.push({
        kind: 'RISK_SIGNAL',
        sourceKey: `signal:maintenance-backlog:${careHomeId}`,
        careHomeId,
        title: `Urgent maintenance is overdue at ${home}`,
        summary: `${group.length} high or critical priority jobs are past their due date.`,
        severity,
        score: group.length,
        recommendation: 'Clear or reschedule the urgent jobs, and check whether any affects fire safety, hoists or hot water.',
        evidence: {
          requiredPermission: 'maintenance:view',
          references: group.slice(0, 5).map((row) => reference('WorkOrder', row.id, row.reference, row.reference, `/maintenance/detail/?id=${row.id}`)),
          figures: { overdue: group.length },
          draftRisk: { title: `Overdue urgent maintenance at ${home}`.slice(0, 160), category: 'Environment and equipment', description: `${group.length} high or critical priority maintenance jobs are overdue.`, ...draftRatingFor(severity) },
        },
      });
    }
    return candidates;
  }

  private async kitchen(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const now = startOfToday();
    const recentStart = new Date(now.getTime() - SIGNAL_RECENT_DAYS * DAY_MS);
    const rows = await this.prisma.kitchenCheck.findMany({
      where: { organisationId, passed: false, checkType: { in: ['FRIDGE_TEMPERATURE', 'FREEZER_TEMPERATURE', 'HOT_HOLDING'] }, recordedAt: { gte: new Date(now.getTime() - SIGNAL_BASELINE_DAYS * DAY_MS) } },
      select: { careHomeId: true, recordedAt: true },
      take: 10000,
    });
    const candidates: InsightCandidate[] = [];
    for (const [careHomeId, group] of groupBy(rows, (row) => row.careHomeId)) {
      const recent = group.filter((row) => row.recordedAt >= recentStart).length;
      const signal = detectCluster({ recent, baselineTotal: group.length - recent, recentDays: SIGNAL_RECENT_DAYS, baselineDays: BASELINE_WINDOW_DAYS });
      if (!signal.triggered) continue;
      const home = homes.get(careHomeId) ?? 'this home';
      candidates.push({
        kind: 'RISK_SIGNAL',
        sourceKey: `signal:kitchen-temperature:${careHomeId}`,
        careHomeId,
        title: `Kitchen temperature checks are failing more often at ${home}`,
        summary: `${recent} failed fridge, freezer or hot-holding checks in the last ${SIGNAL_RECENT_DAYS} days, against about ${signal.expected} expected.`,
        severity: signal.severity,
        score: signal.ratio,
        recommendation: 'Check the equipment and the corrective action recorded for each failure; repair or replace anything that keeps drifting.',
        evidence: {
          requiredPermission: 'catering:view',
          references: [reference('Catering', careHomeId, 'Kitchen checks', 'Kitchen checks', '/catering/')],
          figures: { recent, expected: signal.expected },
          draftRisk: { title: `Kitchen temperature control at ${home}`.slice(0, 160), category: 'Health and safety', description: `${recent} failed temperature checks in ${SIGNAL_RECENT_DAYS} days.`, ...draftRatingFor(signal.severity) },
        },
      });
    }
    return candidates;
  }

  private async infectionControl(organisationId: string, homes: Map<string, string>): Promise<InsightCandidate[]> {
    const now = startOfToday();
    const recentStart = new Date(now.getTime() - SIGNAL_RECENT_DAYS * DAY_MS);
    const [outbreaks, checks] = await Promise.all([
      this.prisma.ipcOutbreak.findMany({ where: { organisationId, deletedAt: null, status: { in: ['SUSPECTED', 'CONFIRMED'] } }, select: { id: true, reference: true, careHomeId: true, status: true } }),
      this.prisma.cleaningCheck.findMany({ where: { organisationId, deletedAt: null, passed: false, scheduledFor: { gte: new Date(now.getTime() - SIGNAL_BASELINE_DAYS * DAY_MS) } }, select: { careHomeId: true, scheduledFor: true } , take: 10000 }),
    ]);
    const candidates: InsightCandidate[] = [];
    for (const [careHomeId, group] of groupBy(outbreaks, (row) => row.careHomeId)) {
      const home = homes.get(careHomeId) ?? 'this home';
      const confirmed = group.some((row) => row.status === 'CONFIRMED');
      candidates.push({
        kind: 'RISK_SIGNAL',
        sourceKey: `signal:ipc-outbreak:${careHomeId}`,
        careHomeId,
        title: `An infection outbreak is active at ${home}`,
        summary: `${group.length} outbreak(s) are open${confirmed ? ', at least one confirmed' : ', not yet confirmed'}.`,
        severity: confirmed ? 'HIGH' : 'MEDIUM',
        score: group.length,
        recommendation: 'Keep control measures, isolation and reporting up to date, and review staffing and visiting arrangements.',
        evidence: { requiredPermission: 'housekeeping:view', references: group.slice(0, 5).map((row) => reference('IpcOutbreak', row.id, row.reference, row.reference, `/housekeeping/`)), figures: { outbreaks: group.length } },
      });
    }
    for (const [careHomeId, group] of groupBy(checks, (row) => row.careHomeId)) {
      const recent = group.filter((row) => row.scheduledFor >= recentStart).length;
      const signal = detectCluster({ recent, baselineTotal: group.length - recent, recentDays: SIGNAL_RECENT_DAYS, baselineDays: BASELINE_WINDOW_DAYS });
      if (!signal.triggered) continue;
      const home = homes.get(careHomeId) ?? 'this home';
      candidates.push({
        kind: 'RISK_SIGNAL',
        sourceKey: `signal:cleaning-failures:${careHomeId}`,
        careHomeId,
        title: `Cleaning checks are failing more often at ${home}`,
        summary: `${recent} failed housekeeping checks in the last ${SIGNAL_RECENT_DAYS} days, against about ${signal.expected} expected.`,
        severity: signal.severity,
        score: signal.ratio,
        recommendation: 'Review the cleaning schedule, staffing and products for the areas that fail, and re-check them.',
        evidence: {
          requiredPermission: 'housekeeping:view',
          references: [reference('Housekeeping', careHomeId, 'Cleaning checks', 'Cleaning checks', '/housekeeping/')],
          figures: { recent, expected: signal.expected },
          draftRisk: { title: `Cleaning standards at ${home}`.slice(0, 160), category: 'Infection control', description: `${recent} failed cleaning checks in ${SIGNAL_RECENT_DAYS} days.`, ...draftRatingFor(signal.severity) },
        },
      });
    }
    return candidates;
  }
}
