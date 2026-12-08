import { randomUUID } from 'node:crypto';
import { STANDARD_SHIFT_TEMPLATES, answerProblems, careClock, cleanAnswers, shiftPeriod, type CareFormDefinition } from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';
import {
  DEMO_ACTIVITY_NOTES, DEMO_ASSIGNMENTS, DEMO_CHANGE_REQUESTS, DEMO_DIAGNOSES, DEMO_FORM_ANSWERS, DEMO_HANDOVERS, DEMO_HOME_SHIFTS,
  DEMO_MEDICATIONS, DEMO_NEW_PLANS, DEMO_PEOPLE_STAFF, DEMO_PLAN_ACTIVITIES, DEMO_RESPONSES,
} from './demo-people.constants';
import { DEMO_SHIFT_TIMES, DEMO_STAFFING } from './demo-rota.constants';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const ACTIVITY_HISTORY_DAYS = 5;

/**
 * Fills the People section: more carers, assignments, care plans and daily records, completed and waiting forms,
 * diagnoses, medication, change requests, handovers and a rota for the other homes. It only adds, in one

 * transaction, and skips whatever is already there, so it can top up an existing demo organisation and be run again.
 * Returns whether it added anything.
 */
export async function seedPeople(prisma: PrismaClient, organisationId: string, passwordHash: string): Promise<boolean> {
  const [homeRows, userRows, roles, residentRows, forms, plans, activities, assignments, courses, trained, existing] = await Promise.all([
    prisma.careHome.findMany({ where: { organisationId } }),
    prisma.user.findMany({ where: { organisationId } }),
    prisma.role.findMany({ where: { organisationId } }),
    prisma.resident.findMany({ where: { organisationId, status: { in: ['ADMITTED', 'IN_HOSPITAL', 'ON_LEAVE'] } } }),
    prisma.careForm.findMany({ where: { organisationId, careHomeId: null, status: 'PUBLISHED' } }),
    prisma.carePlan.findMany({ where: { organisationId } }),
    prisma.careActivity.findMany({ where: { organisationId } }),
    prisma.careAssignment.findMany({ where: { organisationId } }),
    prisma.trainingCourse.findMany({ where: { organisationId } }),
    prisma.trainingRecord.findMany({ where: { organisationId }, select: { userId: true }, distinct: ['userId'] }),
    Promise.all([
      prisma.careFormResponse.findMany({ where: { organisationId }, select: { residentId: true, formKey: true, status: true } }),
      prisma.residentDiagnosis.findMany({ where: { organisationId }, select: { residentId: true, condition: true } }),
      prisma.residentMedication.findMany({ where: { organisationId }, select: { residentId: true, name: true } }),
      prisma.carePlanChangeRequest.findMany({ where: { organisationId }, select: { residentId: true, description: true } }),
      prisma.careHandover.findMany({ where: { organisationId }, select: { note: true } }),
      prisma.careActivityLog.findMany({ where: { organisationId }, select: { activityId: true }, distinct: ['activityId'] }),
      prisma.rotaShift.findMany({ where: { organisationId }, select: { careHomeId: true, shiftDate: true, shiftType: true, userId: true } }),
      prisma.staffAbsence.findMany({ where: { organisationId }, select: { userId: true, startsOn: true } }),
    ]),
  ]);
  const [doneResponses, doneDiagnoses, doneMedications, doneRequests, doneHandovers, loggedActivities, doneShifts, doneAbsences] = existing;
  const homes = new Map(homeRows.map((row) => [row.code, row.id]));
  const residents = new Map(residentRows.map((row) => [row.lastName, row]));
  const people = new Map(userRows.map((row) => [row.email.split('.')[0], { id: row.id, name: row.displayName }]));
  const byEmail = new Map(userRows.map((row) => [row.email, { id: row.id, name: row.displayName }]));
  const known: Record<string, string> = { sarah: 'sarah.mitchell', oakfield: 'david.okafor', willow: 'maya.singh', elm: 'tom.reeves', priya: 'priya.nair', joseph: 'joseph.mensah' };
  for (const [key, local] of Object.entries(known)) {
    const found = byEmail.get(`${local}@careplusparadise.test`);
    if (found) people.set(key, found);
  }
  const newStaff = DEMO_PEOPLE_STAFF.filter((person) => homes.has(person.home) && !byEmail.has(person.email)).map((person) => ({ ...person, id: randomUUID(), name: `${person.firstName} ${person.lastName}` }));
  for (const person of newStaff) people.set(person.key, { id: person.id, name: person.name });
  for (const person of DEMO_PEOPLE_STAFF) {
    const found = byEmail.get(person.email);
    if (found) people.set(person.key, found);
  }
  const person = (key: string) => people.get(key);
  const today = Date.parse(careClock(new Date()).date);
  const dateAt = (offset: number) => new Date(today + offset * DAY).toISOString().slice(0, 10);
  const ago = (days: number, hours = 0) => new Date(Date.now() - days * DAY - hours * HOUR);
  const manager = person('oakfield') ?? person('sarah');
  if (!manager) return false;
  const managerOf: Record<string, string> = { OAK: 'oakfield', WIL: 'willow', ELM: 'elm' };
  const codeOf = new Map(homeRows.map((row) => [row.id, row.code]));
  const approverFor = (careHomeId: string) => person(managerOf[codeOf.get(careHomeId) as string]) ?? manager;
  const place = (surname: string) => {
    const resident = residents.get(surname);
    return resident ? { organisationId, careHomeId: resident.careHomeId, residentId: resident.id } : null;
  };

  // Care plans, with the CP reference sequence carried on.
  const year = new Date().getUTCFullYear();
  const sequence = await prisma.referenceSequence.findUnique({ where: { organisationId_prefix_year: { organisationId, prefix: 'CP', year } } });
  let planNumber = sequence?.lastValue ?? plans.length;
  const newPlans = DEMO_NEW_PLANS.flatMap((plan) => {
    const where = place(plan.resident);
    if (!where || plans.some((row) => row.residentId === where.residentId && row.title === plan.title)) return [];
    const author = person(plan.author) ?? manager;
    const approved = plan.status === 'ACTIVE';
    planNumber++;
    return [{
      ...where, id: randomUUID(), reference: `CP-${year}-${String(planNumber).padStart(4, '0')}`, title: plan.title, domain: plan.domain, summary: 'Demonstration care plan.', goals: plan.goals, interventions: plan.interventions,
      status: plan.status, authorId: author.id, approvedById: approved ? person('sarah')?.id ?? null : null, approvedAt: approved ? ago(14) : null, startDate: approved ? ago(14) : null, reviewDate: approved ? new Date(dateAt(16)) : null,
    }];
  });
  const inUse = [...plans, ...newPlans].filter((plan) => plan.status === 'ACTIVE' || plan.status === 'UNDER_REVIEW');
  const newActivities = inUse
    .filter((plan) => !activities.some((row) => row.carePlanId === plan.id))
    .flatMap((plan) => (DEMO_PLAN_ACTIVITIES[plan.domain] ?? []).map((activity) => ({ ...activity, id: randomUUID(), days: [0, 1, 2, 3, 4, 5, 6], organisationId, careHomeId: plan.careHomeId, residentId: plan.residentId, carePlanId: plan.id })));

  const carersOf = (residentId: string) => Object.entries(DEMO_ASSIGNMENTS).filter(([, names]) => names.some((name) => residents.get(name)?.id === residentId)).map(([key]) => person(key)).filter(Boolean) as { id: string; name: string }[];
  const logged = new Set(loggedActivities.map((row) => row.activityId));
  const logs = [...activities, ...newActivities].flatMap((activity, activityIndex) => {
    const carers = carersOf(activity.residentId);
    if (!carers.length || logged.has(activity.id)) return [];
    return Array.from({ length: ACTIVITY_HISTORY_DAYS }, (_, index) => {
      const daysBack = index + 1;
      const turn = activityIndex + index;
      const outcome = turn % 9 === 4 ? ('REFUSED' as const) : turn % 11 === 7 ? ('NOT_DONE' as const) : ('DONE' as const);
      const carer = carers[turn % carers.length];
      return { organisationId, careHomeId: activity.careHomeId, residentId: activity.residentId, activityId: activity.id, careDate: new Date(dateAt(-daysBack)), outcome, note: outcome === 'DONE' ? DEMO_ACTIVITY_NOTES.DONE[turn % 3] : DEMO_ACTIVITY_NOTES[outcome], recordedById: carer.id, recordedByName: carer.name, recordedAt: ago(daysBack) };
    });
  });

  const newAssignments = Object.entries(DEMO_ASSIGNMENTS).flatMap(([key, names]) => names.flatMap((name) => {
    const where = place(name);
    const carer = person(key);
    if (!where || !carer || assignments.some((row) => row.userId === carer.id && row.residentId === where.residentId)) return [];
    return [{ ...where, userId: carer.id, startsOn: new Date(dateAt(-30)), assignedById: approverFor(where.careHomeId).id }];
  }));

  const responses = DEMO_RESPONSES.flatMap((entry) => {
    const where = place(entry.resident);
    const form = forms.find((row) => row.key === entry.form);
    const by = person(entry.by);
    if (!where || !form || !by || doneResponses.some((row) => row.residentId === where.residentId && row.formKey === entry.form && row.status === entry.status)) return [];
    const definition = form.publishedDefinition as unknown as CareFormDefinition;
    const answers = { ...DEMO_FORM_ANSWERS[entry.form], ...entry.changes };
    const problems = answerProblems(definition, answers);
    if (problems.length) throw new Error(`Demo answers for ${entry.form} do not fit the form: ${problems.join(' ')}`);
    const decider = entry.status === 'PENDING' ? null : approverFor(where.careHomeId);
    return [{
      ...where, formId: form.id, formKey: form.key, formName: form.name, formVersion: form.version, definition: definition as never, answers: cleanAnswers(definition, answers) as never, status: entry.status,
      submittedById: by.id, submittedByName: by.name, submittedAt: ago(entry.daysAgo, 2), decidedById: decider?.id ?? null, decidedByName: decider?.name ?? null, decidedAt: decider ? ago(entry.daysAgo, 1) : null, decisionNote: entry.note ?? null,
    }];
  });
  const applies = [...new Map(responses.map((row) => [`${row.residentId}:${row.formKey}`, { organisationId, residentId: row.residentId, formKey: row.formKey, applies: true, setById: manager.id }])).values()];

  const diagnoses = Object.entries(DEMO_DIAGNOSES).flatMap(([name, entries]) => (place(name) ? entries.filter((entry) => !doneDiagnoses.some((row) => row.residentId === place(name)!.residentId && row.condition === entry.condition)).map(({ yearsAgo, ...entry }) => ({ ...place(name)!, ...entry, diagnosedOn: new Date(dateAt(-365 * yearsAgo)) })) : []));
  const medications = Object.entries(DEMO_MEDICATIONS).flatMap(([name, entries]) => (place(name) ? entries.filter((entry) => !doneMedications.some((row) => row.residentId === place(name)!.residentId && row.name === entry.name)).map((entry) => ({ ...place(name)!, ...entry, prescriber: residents.get(name)?.gpName ?? null, startDate: new Date(dateAt(-200)) })) : []));

  const changeRequests = DEMO_CHANGE_REQUESTS.flatMap((entry) => {
    const where = place(entry.resident);
    const plan = where && inUse.find((row) => row.residentId === where.residentId && row.domain === entry.domain);
    const by = person(entry.by);
    const repeated = where && doneRequests.some((row) => row.residentId === where.residentId && row.description === entry.description);
    return where && plan && by && !repeated ? [{ ...where, carePlanId: plan.id, description: entry.description, requestedById: by.id, requestedByName: by.name }] : [];
  });

  const handovers = DEMO_HANDOVERS.flatMap((entry) => {
    const where = place(entry.resident);
    const by = person(entry.by);
    if (!where || !by || doneHandovers.some((row) => row.note === entry.note)) return [];
    const id = randomUUID();
    const reads = entry.readBy.map(person).filter(Boolean).map((reader) => ({ handoverId: id, userId: reader!.id, userName: reader!.name }));
    return [{ row: { ...where, id, note: entry.note, isImportant: entry.important, authorId: by.id, authorName: by.name, createdAt: ago(0, entry.hoursAgo) }, reads }];
  });

  const shifts = DEMO_HOME_SHIFTS.flatMap((plan) => {
    const careHomeId = homes.get(plan.home);
    const worker = plan.person ? person(plan.person) : null;
    if (!careHomeId || (plan.person && !worker)) return [];
    const times = DEMO_SHIFT_TIMES[plan.template];
    const date = dateAt(plan.day);
    if (doneShifts.some((row) => row.careHomeId === careHomeId && row.shiftType === plan.template && row.userId === (worker?.id ?? null) && row.shiftDate.toISOString().slice(0, 10) === date)) return [];
    return [{ organisationId, careHomeId, ...times, ...shiftPeriod(date, times.startTime, times.endTime), userId: worker?.id ?? null, shiftDate: new Date(date), shiftType: plan.template, status: 'PUBLISHED' as const, publishedAt: new Date(), createdById: approverFor(careHomeId).id }];
  });
  // Homes the rota demo did not set up get the same templates and minimum staffing.
  const configured = new Set((await prisma.rotaShiftTemplate.findMany({ where: { organisationId }, select: { careHomeId: true } })).map((row) => row.careHomeId));
  const bare = [...new Set(DEMO_HOME_SHIFTS.map((plan) => homes.get(plan.home)))].filter((id): id is string => !!id && !configured.has(id));

  // Every member of staff without a training record gets a full set, so My training is never empty.
  const hasTraining = new Set(trained.map((row) => row.userId));
  const untrained = [...newStaff.map((staff) => staff.id), ...userRows.filter((row) => !hasTraining.has(row.id)).map((row) => row.id)];
  const training = untrained.flatMap((userId) => courses.map((course, index) => ({
    organisationId, userId, courseId: course.id, completedAt: ago(60 + index * 20), expiresAt: course.validityMonths ? new Date(ago(60 + index * 20).getTime() + course.validityMonths * 30 * DAY) : null, recordedById: manager.id,
  })));

  const absent = person('amara');
  const oak = homes.get('OAK');

  const added = [newStaff, newPlans, newActivities, logs, newAssignments, responses, diagnoses, medications, changeRequests, handovers, shifts, bare, training].some((rows) => rows.length > 0);
  if (!added) return false;
  await prisma.$transaction([
    prisma.user.createMany({ data: newStaff.map((staff) => ({ id: staff.id, organisationId, firstName: staff.firstName, lastName: staff.lastName, displayName: staff.name, email: staff.email, jobTitle: staff.jobTitle, passwordHash, accountStatus: 'ACTIVE' as const, activatedAt: new Date() })) }),
    prisma.userRoleAssignment.createMany({ data: newStaff.map((staff) => ({ organisationId, userId: staff.id, roleId: roles.find((role) => role.key === staff.role)!.id, scopeType: 'CARE_HOME' as const, careHomeId: homes.get(staff.home) })) }),
    prisma.trainingRecord.createMany({ data: training }),
    prisma.carePlan.createMany({ data: newPlans }),
    prisma.careActivity.createMany({ data: newActivities }),
    prisma.careActivityLog.createMany({ data: logs }),
    prisma.careAssignment.createMany({ data: newAssignments }),
    prisma.careFormResponse.createMany({ data: responses }),
    prisma.residentCareForm.createMany({ data: applies, skipDuplicates: true }),
    prisma.residentDiagnosis.createMany({ data: diagnoses }),
    prisma.residentMedication.createMany({ data: medications }),
    prisma.carePlanChangeRequest.createMany({ data: changeRequests }),
    prisma.careHandover.createMany({ data: handovers.map((entry) => entry.row) }),
    prisma.careHandoverRead.createMany({ data: handovers.flatMap((entry) => entry.reads) }),
    prisma.rotaShiftTemplate.createMany({ data: bare.flatMap((careHomeId) => STANDARD_SHIFT_TEMPLATES.map((template) => ({ ...template, organisationId, careHomeId }))) }),
    prisma.staffingRequirement.createMany({ data: bare.flatMap((careHomeId) => DEMO_STAFFING.map((requirement) => ({ ...requirement, organisationId, careHomeId }))) }),
    prisma.rotaShift.createMany({ data: shifts }),
    ...(absent && oak && !doneAbsences.some((row) => row.userId === absent.id && row.startsOn.toISOString().slice(0, 10) === dateAt(12)) ? [prisma.staffAbsence.create({ data: { organisationId, careHomeId: oak, userId: absent.id, type: 'ANNUAL', startsOn: new Date(dateAt(12)), endsOn: new Date(dateAt(14)), requestedById: absent.id } })] : []),
    prisma.referenceSequence.upsert({ where: { organisationId_prefix_year: { organisationId, prefix: 'CP', year } }, create: { organisationId, prefix: 'CP', year, lastValue: planNumber }, update: { lastValue: planNumber } }),
  ]);
  return true;
}
