import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { AUDIT_FREQUENCY_DAYS_DEFAULT, DAY_MS } from '../constants/insight.constants';
import { FREQUENCY_DAYS } from '../helpers/compliance-prediction.helper';
import { recommendAudit } from '../helpers/audit-recommendation.helper';
import type { InsightCandidate } from '../interfaces/insight-candidate.interface';
import { daysBetween, groupBy, reference, startOfToday } from './generator.helpers';

/** Intelligent audit recommendations: which audit to schedule next at which home, and why. */
@Injectable()
export class AuditRecommendationGenerator {
  constructor(private readonly prisma: PrismaService) {}

  async generate(organisationId: string): Promise<InsightCandidate[]> {
    const today = startOfToday();
    const [audits, templates, homes, incidents, gaps] = await Promise.all([
      this.prisma.audit.findMany({ where: { organisationId, deletedAt: null, status: { not: 'CANCELLED' } }, select: { id: true, reference: true, title: true, careHomeId: true, status: true, result: true, frequency: true, scheduledDate: true, dueDate: true, template: { select: { code: true } } }, orderBy: { dueDate: 'desc' }, take: 5000 }),
      this.prisma.auditTemplate.findMany({ where: { organisationId, deletedAt: null, status: 'PUBLISHED' }, select: { id: true, code: true, name: true, version: true }, orderBy: { version: 'desc' } }),
      this.prisma.careHome.findMany({ where: { organisationId, deletedAt: null, operatingStatus: { not: 'CLOSED' } }, select: { id: true, name: true } }),
      this.prisma.incident.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null, incidentAt: { gte: new Date(today.getTime() - 30 * DAY_MS) } }, _count: { _all: true } }),
      this.prisma.complianceAssignment.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null, status: { in: ['NON_COMPLIANT', 'PARTIALLY_COMPLIANT', 'EXPIRED'] } }, _count: { _all: true } }),
    ]);
    const newestTemplate = new Map<string, (typeof templates)[number]>();
    for (const template of templates) if (!newestTemplate.has(template.code)) newestTemplate.set(template.code, template);
    const incidentCount = new Map(incidents.map((row) => [row.careHomeId, row._count._all]));
    const gapCount = new Map(gaps.map((row) => [row.careHomeId, row._count._all]));
    const homeName = new Map(homes.map((home) => [home.id, home.name]));

    const candidates: InsightCandidate[] = [];
    for (const [key, history] of groupBy(audits, (audit) => `${audit.careHomeId}:${audit.template.code}`)) {
      const [careHomeId, templateCode] = key.split(':');
      const template = newestTemplate.get(templateCode);
      if (!template || !homeName.has(careHomeId)) continue;
      const finished = history.filter((audit) => audit.status === 'APPROVED');
      const last = finished[0];
      if (!last) continue;
      const frequencyDays = FREQUENCY_DAYS[last.frequency] ?? AUDIT_FREQUENCY_DAYS_DEFAULT;
      const recommendation = recommendAudit({
        daysSinceLastAudit: daysBetween(last.dueDate, today),
        frequencyDays,
        lastResult: last.result,
        recentIncidents: incidentCount.get(careHomeId) ?? 0,
        complianceGaps: gapCount.get(careHomeId) ?? 0,
        hasOpenAudit: history.some((audit) => ['SCHEDULED', 'IN_PROGRESS', 'RETURNED', 'SUBMITTED'].includes(audit.status)),
      });
      if (!recommendation.severity) continue;
      const home = homeName.get(careHomeId) as string;
      candidates.push({
        kind: 'AUDIT_RECOMMENDATION',
        sourceKey: `recommend:audit:${key}`,
        careHomeId,
        title: `Schedule “${template.name}” at ${home}`,
        summary: `Worth scheduling because ${recommendation.reasons.join(', ')}.`,
        severity: recommendation.severity,
        score: Math.round(recommendation.score * 100),
        recommendation: 'Schedule this audit with an auditor who did not carry out the last one, and a due date within the next two weeks.',
        evidence: {
          requiredPermission: 'audit:view',
          references: [
            reference('AuditTemplate', template.id, template.code, template.name, `/audits/?schedule=true&templateId=${template.id}&careHomeId=${careHomeId}`),
            reference('Audit', last.id, last.reference, last.title, `/audits/detail/?id=${last.id}`),
          ],
          figures: { score: Math.round(recommendation.score * 100), frequencyDays },
          scheduleAudit: { templateId: template.id, careHomeId, templateName: template.name },
        },
      });
    }
    return candidates;
  }
}
