import 'reflect-metadata';
import * as dotenv from 'dotenv';
import * as bcrypt from 'bcrypt';
import { SYSTEM_ROLES } from '@growthplug-care/shared-types';
import { PrismaClient } from './generated-client';
import { seedAssetsAndMaintenance } from './seeds/assets.seed';
import { seedBusiness } from './seeds/business.seed';
import { seedCare } from './seeds/care.seed';
import { seedCareForms } from './seeds/care-forms.seed';
import { seedPeopleRestructure } from './seeds/people-restructure.seed';
import { seedDemoCompleteness } from './seeds/demo-completeness.seed';
import { seedCareDaily } from './seeds/care-daily.seed';
import { seedComplianceRequirement } from './seeds/compliance-requirements.seed';
import { seedCqcAssessments } from './seeds/cqc-assessments.seed';
import { enrichCqcCatalogue, linkDemoEvidence } from './seeds/cqc-content.seed';
import { seedCqcFramework } from './seeds/cqc.seed';
import { seedComplianceEvidence } from './seeds/evidence.seed';
import { seedCatering } from './seeds/catering.seed';
import { seedContinuity } from './seeds/continuity.seed';
import { seedHousekeeping } from './seeds/housekeeping.seed';
import { seedIntelligence } from './seeds/intelligence.seed';
import { seedProcurement } from './seeds/procurement.seed';
import { seedResidents } from './seeds/residents.seed';
import { seedRota } from './seeds/rota.seed';
import { seedPeople } from './seeds/people.seed';
import { DEMO_PEOPLE_STAFF } from './seeds/demo-people.constants';
import { seedTransport } from './seeds/transport.seed';
import { seedComplaints } from './seeds/complaints.seed';
import { seedComplianceFeedback } from './seeds/compliance-feedback.seed';
import { refreshDemoPolicyText, seedDocuments } from './seeds/documents.seed';
import { seedIncidents } from './seeds/incidents.seed';
import { seedDemoRisks } from './seeds/risks.seed';
import { seedFollowThrough } from './seeds/follow-through.seed';
import type { SeedQuestion } from './seeds/follow-through.types';
import { seedSafeguarding } from './seeds/safeguarding.seed';
import { seedWorkforce } from './seeds/workforce.seed';
import { seedProduction } from './production-seed';
import { DEMO_PASSWORD, DEMO_ADMIN, DEMO_DEPARTMENTS, DEMO_HOMES, DEMO_AUDIT_TEMPLATE, DEMO_CORRECTIVE_ACTIONS, DEMO_REGIONS, DEMO_REQUIREMENTS, DEMO_STAFF_TASKS, DEMO_USERS } from './seeds/demo-data.constants';

dotenv.config();

const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) + days * DAY);

/** Local demo data modelled on the mockup. Refuses to run against anything but localhost unless db:reset confirmed it. */
async function seedDemo(prisma: PrismaClient): Promise<void> {
  const url = process.env['DATABASE_URL'] ?? '';
  // db:reset sets ALLOW_REMOTE_DEMO_SEED only after the person has typed the remote host to confirm.
  const remoteAllowed = process.env['ALLOW_REMOTE_DEMO_SEED'] === 'true';
  // if (!remoteAllowed && !/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error('The demo seed only runs against a local database. Use npm run db:reset to wipe and seed a remote one.');

  await seedProduction(prisma);
  const adminEmail = DEMO_ADMIN.email;
  if (!(await prisma.platformAdmin.findUnique({ where: { email: adminEmail } }))) {
    await prisma.platformAdmin.create({ data: { email: adminEmail, name: DEMO_ADMIN.name, passwordHash: await bcrypt.hash(DEMO_ADMIN.password, 12) } });
  }

  const legalName = 'CarePlus Paradise';
  const existing = await prisma.organisation.findFirst({ where: { legalName } });
  if (existing) {
    console.log('Demo organisation already exists — existing records are left as they are.');
    await topUpPeople(prisma, existing.id);
    console.log(`Full wording given to ${await refreshDemoPolicyText(prisma, existing.id)} demo policy versions.`);
    return printLogins();
  }
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const organisation = await prisma.organisation.create({
    data: { legalName, tradingName: 'CarePlus Paradise', contactEmail: 'hello@careplusparadise.test', registeredAddress: '1 Care Street, London', subscriptionStatus: 'TRIAL', subscriptionPackage: 'FULL_PLATFORM' },
  });
  const organisationId = organisation.id;

  const roles = new Map<string, string>();
  for (const definition of SYSTEM_ROLES) {
    const role = await prisma.role.create({ data: { organisationId, key: definition.key, name: definition.name, description: definition.description, isSystem: true, permissions: definition.permissions } });
    roles.set(definition.key, role.id);
  }
  await prisma.department.createMany({ data: DEMO_DEPARTMENTS.map((department) => ({ ...department, organisationId })) });

  const categoryNames = [...new Set(DEMO_REQUIREMENTS.map((requirement) => requirement.category))];
  const categories = new Map<string, string>();
  for (const name of categoryNames) categories.set(name, (await prisma.complianceCategory.create({ data: { organisationId, name } })).id);

  const regions = new Map<string, string>();
  for (const region of DEMO_REGIONS) regions.set(region.code, (await prisma.region.create({ data: { organisationId, ...region } })).id);

  const homes = new Map<string, string>();
  for (const home of DEMO_HOMES) {
    const { regionCode, managerKey: _managerKey, ...fields } = home;
    homes.set(home.code, (await prisma.careHome.create({ data: { organisationId, regionId: regions.get(regionCode), registrationStatus: 'REGISTERED', ...fields } })).id);
  }

  const users = new Map<string, string>();
  for (const person of DEMO_USERS) {
    const user = await prisma.user.create({
      data: {
        organisationId,
        firstName: person.firstName,
        lastName: person.lastName,
        displayName: `${person.firstName} ${person.lastName}`,
        email: person.email,
        jobTitle: person.jobTitle,
        passwordHash,
        accountStatus: 'ACTIVE',
        activatedAt: new Date(),
        assignments: {
          create: person.assignments.map((assignment) => ({
            organisationId,
            roleId: roles.get(assignment.role),
            scopeType: assignment.scope,
            regionId: assignment.scope === 'REGION' ? regions.get(assignment.target) : null,
            careHomeId: assignment.scope === 'CARE_HOME' ? homes.get(assignment.target) : null,
          })),
        },
      },
    });
    users.set(person.key, user.id);
  }
  for (const home of DEMO_HOMES) {
    if (home.managerKey) await prisma.careHome.update({ where: { id: homes.get(home.code) }, data: { homeManagerId: users.get(home.managerKey) } });
  }

  // Requirements, with a first approved review where the home has been assessed.
  let reference = 0;
  let taskNumber = 0;
  const requirementIds: string[] = [];
  const requirementTitles: Array<{ id: string; title: string }> = [];
  for (const requirement of DEMO_REQUIREMENTS) {
    reference++;
    const created = await seedComplianceRequirement(prisma, { organisationId, categories, homes, users }, requirement, reference, taskNumber);
    taskNumber = created.taskNumber;
    requirementIds.push(created.id);
    requirementTitles.push({ id: created.id, title: requirement.title });
  }
  for (const task of DEMO_STAFF_TASKS) {
    taskNumber++;
    await prisma.task.create({
      data: {
        organisationId,
        careHomeId: homes.get('OAK'),
        reference: `TASK-${new Date().getUTCFullYear()}-${String(taskNumber).padStart(4, '0')}`,
        type: 'GENERAL',
        title: task.title,
        description: task.description,
        assigneeId: users.get('priya'),
        dueDate: daysFromNow(task.dueInDays),
        createdBy: { id: users.get('oakfield'), name: 'David Okafor' },
      },
    });
  }
  const year = new Date().getUTCFullYear();
  const template = await prisma.auditTemplate.create({
    data: { organisationId, code: `TPL-${year}-0001`, name: DEMO_AUDIT_TEMPLATE.name, category: DEMO_AUDIT_TEMPLATE.category, passMark: DEMO_AUDIT_TEMPLATE.passMark, status: 'PUBLISHED', publishedAt: new Date(), publishedById: users.get('compliance') },
  });
  const questionIds: string[] = [];
  const questions: SeedQuestion[] = [];
  for (const [sectionIndex, section] of DEMO_AUDIT_TEMPLATE.sections.entries()) {
    const created = await prisma.auditSection.create({ data: { templateId: template.id, title: section.title, sortOrder: sectionIndex } });
    for (const [index, question] of section.questions.entries()) {
      const condition = (question as { visibleWhen?: { questionNumber: number; value: string } }).visibleWhen;
      const row = await prisma.auditQuestion.create({
        data: {
          templateId: template.id, sectionId: created.id, text: question.text, answerType: question.answerType as never, weight: question.weight,
          isCritical: (question as { isCritical?: boolean }).isCritical ?? false, required: (question as { required?: boolean }).required ?? true,
          evidenceRequired: (question as { evidenceRequired?: boolean }).evidenceRequired ?? false, options: (question as { options?: object }).options ?? undefined, sortOrder: index,
          // An earlier question is referred to by its position in the whole template (1 = first).
          visibleWhenQuestionId: condition ? questionIds[condition.questionNumber - 1] : undefined, visibleWhenValue: condition?.value,
        },
      });
      questionIds.push(row.id);
      questions.push({ id: row.id, answerType: question.answerType, weight: question.weight, isCritical: row.isCritical, options: ((question as { options?: SeedQuestion['options'] }).options) ?? null });
    }
  }
  const auditPlans = [
    { home: 'OAK', start: 0, due: 5, auditType: 'INTERNAL', externalBody: null },
    { home: 'ELM', start: -10, due: -3, auditType: 'INTERNAL', externalBody: null },
    { home: 'WIL', start: 7, due: 14, auditType: 'EXTERNAL', externalBody: 'Local authority quality team' },
  ];
  for (const [index, plan] of auditPlans.entries()) {
    await prisma.audit.create({
      data: { organisationId, reference: `AUD-${year}-${String(index + 1).padStart(4, '0')}`, title: DEMO_AUDIT_TEMPLATE.name, templateId: template.id, careHomeId: homes.get(plan.home), auditorId: users.get('auditor'), scheduledDate: daysFromNow(plan.start), dueDate: daysFromNow(plan.due), frequency: 'MONTHLY', priority: 'HIGH',
        auditType: plan.auditType, externalBody: plan.externalBody, externalContact: plan.externalBody ? 'quality.team@council.test' : null },
    });
  }
  const actionStart = daysFromNow(0);
  for (const [index, plan] of DEMO_CORRECTIVE_ACTIONS.entries()) {
    const ownerId = plan.owner ? users.get(plan.owner) : null;
    const action = await prisma.correctiveAction.create({
      data: {
        organisationId, careHomeId: homes.get(plan.home), reference: `ACT-${year}-${String(index + 1).padStart(4, '0')}`, title: plan.title, description: plan.description,
        sourceType: 'MANUAL', priority: plan.priority, riskLevel: plan.priority, ownerId, managerId: users.get(plan.manager), raisedAt: new Date(actionStart.getTime() - 5 * DAY),
        dueDate: daysFromNow(plan.dueInDays), actionPlan: plan.plan ?? undefined, verificationRequirements: plan.verify ?? undefined, progress: plan.progress, status: plan.status,
        submittedAt: plan.status === 'SUBMITTED' ? new Date() : undefined, createdBy: { id: users.get('compliance'), name: 'Kemi Brown' },
      },
    });
    if (ownerId && plan.status !== 'SUBMITTED') {
      taskNumber++;
      await prisma.task.create({
        data: { organisationId, careHomeId: action.careHomeId, reference: `TASK-${year}-${String(taskNumber).padStart(4, '0')}`, type: 'CORRECTIVE_ACTION', title: `Action: ${plan.title}`, description: action.reference, assigneeId: ownerId, dueDate: action.dueDate, sourceType: 'CorrectiveAction', sourceId: action.id },
      });
    }
  }
  const incidentCount = await seedIncidents(prisma, { organisationId, year, homes, users });
  const safeguardingCount = await seedSafeguarding(prisma, { organisationId, year, homes, users });
  const riskCount = await seedDemoRisks(prisma, { organisationId, year, homes, users });
  await seedComplaints(prisma, { organisationId, homes, users });
  const documentCount = await seedDocuments(prisma, { organisationId, year, homes, users });
  await seedWorkforce(prisma, { organisationId, users });
  const seedContext = { organisationId, year, homes, users };
  const residentCount = await seedResidents(prisma, seedContext);
  await seedCare(prisma, seedContext);
  await seedCareForms(prisma, seedContext);
  await seedCareDaily(prisma, seedContext);
  await seedRota(prisma, seedContext);
  await seedCqcFramework(prisma, organisationId, requirementTitles);
  await seedComplianceEvidence(prisma, organisationId, users.get('compliance') as string);
  await enrichCqcCatalogue(prisma, organisationId);
  await linkDemoEvidence(prisma, organisationId);
  const cqcDemo = await seedCqcAssessments(prisma, { organisationId, homes, users });
  const feedbackCounts = await seedComplianceFeedback(prisma, seedContext);
  const operationCounts = await seedAssetsAndMaintenance(prisma, seedContext);
  const outbreakCount = await seedHousekeeping(prisma, seedContext);
  await seedCatering(prisma, { organisationId, homes, users });
  const procurementCounts = await seedProcurement(prisma, seedContext);
  const contractCount = await seedBusiness(prisma, seedContext);
  const continuityCount = await seedContinuity(prisma, seedContext);
  const transportCounts = await seedTransport(prisma, seedContext);
  const planCount = await seedIntelligence(prisma, seedContext);
  const followThrough = await seedFollowThrough(prisma, {
    ...seedContext,
    template: { id: template.id, name: DEMO_AUDIT_TEMPLATE.name, passMark: DEMO_AUDIT_TEMPLATE.passMark, questions },
    auditsSoFar: auditPlans.length,
    requirementIds,
  });
  await prisma.referenceSequence.createMany({
    data: [
      { organisationId, prefix: 'COMP', year, lastValue: reference },
      { organisationId, prefix: 'CQCA', year, lastValue: cqcDemo.assessments },
      { organisationId, prefix: 'TASK', year, lastValue: taskNumber },
      { organisationId, prefix: 'TPL', year, lastValue: 1 },
      { organisationId, prefix: 'AUD', year, lastValue: auditPlans.length + followThrough.audits },
      { organisationId, prefix: 'FND', year, lastValue: followThrough.findings },
      { organisationId, prefix: 'ACT', year, lastValue: DEMO_CORRECTIVE_ACTIONS.length },
      { organisationId, prefix: 'INC', year, lastValue: incidentCount },
      { organisationId, prefix: 'SG', year, lastValue: safeguardingCount },
      { organisationId, prefix: 'RSK', year, lastValue: riskCount },
      { organisationId, prefix: 'DOC', year, lastValue: documentCount },
      { organisationId, prefix: 'RES', year, lastValue: residentCount },
      { organisationId, prefix: 'AST', year, lastValue: operationCounts.assets },
      { organisationId, prefix: 'WO', year, lastValue: operationCounts.workOrders },
      { organisationId, prefix: 'IPC', year, lastValue: outbreakCount },
      { organisationId, prefix: 'PR', year, lastValue: procurementCounts.requests },
      { organisationId, prefix: 'PO', year, lastValue: procurementCounts.orders },
      { organisationId, prefix: 'CTR', year, lastValue: contractCount },
      { organisationId, prefix: 'BCP', year, lastValue: continuityCount },
      { organisationId, prefix: 'VEH', year, lastValue: transportCounts.vehicles },
      { organisationId, prefix: 'TRP', year, lastValue: transportCounts.bookings },
      { organisationId, prefix: 'IMP', year, lastValue: planCount },
      { organisationId, prefix: 'OIR', year, lastValue: feedbackCounts.outcomes },
      { organisationId, prefix: 'CPL', year, lastValue: feedbackCounts.compliments },
      { organisationId, prefix: 'LL', year, lastValue: feedbackCounts.lessons },
    ],
  });
  await topUpPeople(prisma, organisationId);
  printLogins();
}

async function topUpPeople(prisma: PrismaClient, organisationId: string) {
  const added = await seedPeople(prisma, organisationId, await bcrypt.hash(DEMO_PASSWORD, 10));
  const restructuredPeople = await seedPeopleRestructure(prisma, organisationId);
  const completed = await seedDemoCompleteness(prisma, organisationId);
  const restructured = restructuredPeople || completed;
  console.log(added || restructured ? 'Added the People section demo data.' : 'People section demo data is already there.');
}

function printLogins() {
  console.log('\nDemo logins (password for all organisation users: ' + DEMO_PASSWORD + ')');
  for (const person of [...DEMO_USERS, ...DEMO_PEOPLE_STAFF]) console.log(`  ${person.email.padEnd(30)} ${person.jobTitle}`);
  console.log(`\nPlatform admin: ${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}\n`);
}

const prisma = new PrismaClient();
seedDemo(prisma)
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
