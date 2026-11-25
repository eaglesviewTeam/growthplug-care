import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { DEFAULT_RISK_SCORING_MODEL, type ImportEntity, type RiskScoringModelInput } from '@growthplug-care/shared-types';
import { actionKey } from './definitions/actions.definition';
import { auditTemplateKey } from './definitions/audit-templates.definition';
import { careHomeKey } from './definitions/care-homes.definition';
import { complaintKey } from './definitions/complaints.definition';
import { complianceKey } from './definitions/compliance.definition';
import { documentKey } from './definitions/documents.definition';
import { incidentKey } from './definitions/incidents.definition';
import { regionKey } from './definitions/regions.definition';
import { riskKey } from './definitions/risks.definition';
import { trainingKey } from './definitions/training.definition';
import { userKey } from './definitions/users.definition';
import { lookupKey } from './helpers/import-field.helper';
import type { ImportLookups } from './interfaces/import-definition.interface';

/** Loads what rows are checked against: the structure that already exists and the records that would clash. */
@Injectable()
export class ImportLookupsService {
  constructor(private readonly prisma: PrismaService) {}

  async load(organisationId: string, importerId: string, entity: ImportEntity): Promise<ImportLookups> {
    const where = { organisationId };
    const [regions, homes, users, roles, departments, complianceCategories, incidentCategories, documentCategories, courses, riskModel] = await Promise.all([
      this.prisma.region.findMany({ where, select: { id: true, code: true } }),
      this.prisma.careHome.findMany({ where, select: { id: true, code: true } }),
      this.prisma.user.findMany({ where, select: { id: true, email: true } }),
      this.prisma.role.findMany({ where, select: { id: true, key: true, name: true } }),
      this.prisma.department.findMany({ where, select: { id: true, name: true } }),
      this.prisma.complianceCategory.findMany({ where, select: { id: true, name: true } }),
      this.prisma.incidentCategory.findMany({ where, select: { id: true, name: true } }),
      this.prisma.documentCategory.findMany({ where, select: { id: true, name: true } }),
      this.prisma.trainingCourse.findMany({ where, select: { id: true, code: true, validityMonths: true } }),
      this.prisma.riskScoringModel.findUnique({ where: { organisationId } }),
    ]);
    const homeCodeById = new Map(homes.map((home) => [home.id, home.code]));
    const emailById = new Map(users.map((user) => [user.id, user.email]));
    const roleIdByKey = new Map<string, string>();
    for (const role of roles) {
      roleIdByKey.set(lookupKey(role.key), role.id);
      roleIdByKey.set(lookupKey(role.name), role.id);
    }
    const lookups: ImportLookups = {
      organisationId,
      importerId,
      regionIdByCode: new Map(regions.map((region) => [lookupKey(region.code), region.id])),
      homeIdByCode: new Map(homes.map((home) => [lookupKey(home.code), home.id])),
      userIdByEmail: new Map(users.map((user) => [lookupKey(user.email), user.id])),
      roleIdByKey,
      departmentIdByName: new Map(departments.map((department) => [lookupKey(department.name), department.id])),
      complianceCategoryIdByName: new Map(complianceCategories.map((category) => [lookupKey(category.name), category.id])),
      incidentCategoryIdByName: new Map(incidentCategories.map((category) => [lookupKey(category.name), category.id])),
      documentCategoryIdByName: new Map(documentCategories.map((category) => [lookupKey(category.name), category.id])),
      courseByCode: new Map(courses.map((course) => [lookupKey(course.code), { id: course.id, validityMonths: course.validityMonths }])),
      existingKeys: emptyKeys(),
      riskModel: riskModel
        ? ({ likelihoodLabels: riskModel.likelihoodLabels, impactLabels: riskModel.impactLabels, bandThresholds: riskModel.bandThresholds, controlReductions: riskModel.controlReductions } as unknown as RiskScoringModelInput)
        : DEFAULT_RISK_SCORING_MODEL,
    };
    lookups.existingKeys[entity] = await this.existing(entity, organisationId, homeCodeById, emailById);
    return lookups;
  }

  /** The keys of records of one entity that already exist, built the same way the definitions build theirs. */
  private async existing(entity: ImportEntity, organisationId: string, homeCodeById: Map<string, string>, emailById: Map<string, string>): Promise<Set<string>> {
    const where = { organisationId };
    const homeCode = (id: string | null) => (id ? (homeCodeById.get(id) ?? '') : '');
    switch (entity) {
      case 'REGIONS':
        return new Set((await this.prisma.region.findMany({ where, select: { code: true } })).map((row) => regionKey(row.code)));
      case 'CARE_HOMES':
        return new Set([...homeCodeById.values()].map(careHomeKey));
      case 'USERS':
        // Sign-in emails are unique across every organisation.
        return new Set((await this.prisma.user.findMany({ select: { email: true } })).map((row) => userKey(row.email)));
      case 'COMPLIANCE':
        return new Set((await this.prisma.complianceRequirement.findMany({ where, select: { title: true } })).map((row) => complianceKey(row.title)));
      case 'AUDIT_TEMPLATES':
        return new Set((await this.prisma.auditTemplate.findMany({ where, select: { code: true } })).map((row) => auditTemplateKey(row.code)));
      case 'ACTIONS':
        return new Set((await this.prisma.correctiveAction.findMany({ where, select: { title: true, careHomeId: true } })).map((row) => actionKey(row.title, homeCode(row.careHomeId))));
      case 'RISKS':
        return new Set((await this.prisma.risk.findMany({ where, select: { title: true, careHomeId: true } })).map((row) => riskKey(row.title, homeCode(row.careHomeId))));
      case 'INCIDENTS':
        return new Set((await this.prisma.incident.findMany({ where, select: { title: true, careHomeId: true, incidentAt: true } })).map((row) => incidentKey(row.title, homeCode(row.careHomeId), row.incidentAt)));
      case 'COMPLAINTS':
        return new Set((await this.prisma.complaint.findMany({ where, select: { complainantName: true, careHomeId: true, receivedAt: true } })).map((row) => complaintKey(row.complainantName, homeCode(row.careHomeId), row.receivedAt)));
      case 'DOCUMENTS':
        return new Set((await this.prisma.document.findMany({ where, select: { title: true, careHomeId: true } })).map((row) => documentKey(row.title, homeCode(row.careHomeId))));
      case 'TRAINING': {
        const courses = new Map((await this.prisma.trainingCourse.findMany({ where, select: { id: true, code: true } })).map((course) => [course.id, course.code]));
        const records = await this.prisma.trainingRecord.findMany({ where, select: { userId: true, courseId: true, completedAt: true } });
        return new Set(records.map((row) => trainingKey(emailById.get(row.userId) ?? '', courses.get(row.courseId) ?? '', row.completedAt)));
      }
    }
  }
}

function emptyKeys(): ImportLookups['existingKeys'] {
  return { REGIONS: new Set(), CARE_HOMES: new Set(), USERS: new Set(), COMPLIANCE: new Set(), AUDIT_TEMPLATES: new Set(), ACTIONS: new Set(), RISKS: new Set(), INCIDENTS: new Set(), COMPLAINTS: new Set(), DOCUMENTS: new Set(), TRAINING: new Set() };
}
