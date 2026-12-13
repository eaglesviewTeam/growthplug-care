import type { PrismaClient } from '../generated-client';
import { seedMedicationSamples } from './medication-samples.seed';
import { seedMedicationOversightSamples } from './medication-oversight-samples.seed';

const DAY = 86_400_000;
export const STAFF_FORM_KEY = 'staff-wellbeing';

export const STAFF_WELLBEING_FORM = {
  sections: [
    {
      id: 'staff-wellbeing-1',
      title: 'How are you?',
      questions: [
        { id: 'feeling', label: 'How are you feeling about work this week?', type: 'SINGLE_CHOICE', required: true, options: ['Very well', 'Well', 'Coping', 'Struggling'] },
        { id: 'workload', label: 'Is your workload manageable?', type: 'YES_NO', required: true },
        { id: 'support', label: 'What support would help?', type: 'LONG_TEXT', required: false, showWhen: { questionId: 'feeling', equals: 'Struggling' } },
        { id: 'talk', label: 'Would you like a manager to talk to you?', type: 'YES_NO', required: false },
      ],
    },
  ],
};

/** Pre-employment checks that are demonstrably cleared, requested or have an issue, so the checks page shows every state. */
const CHECK_TYPES = ['IDENTITY', 'RIGHT_TO_WORK', 'DBS', 'REFERENCES', 'EMPLOYMENT_HISTORY', 'QUALIFICATIONS', 'HEALTH_DECLARATION'] as const;

const DEMO_READING_CATEGORIES = [
  { name: 'Pain score', unit: 'out of 10', isNumeric: true, normalMin: 0, normalMax: 3 },
  { name: 'Ketones', unit: 'mmol/L', isNumeric: true, normalMin: 0, normalMax: 0.6 },
  { name: 'Skin check', unit: null, isNumeric: false, normalMin: null, normalMax: null },
];

/**
 * Demo data for the People restructure: a staff form with its assignments, pre-employment checks for staff and the
 * home's own kinds of reading. It only adds what is missing, so it can top up an existing demo organisation and be run again.
 */
export async function seedPeopleRestructure(prisma: PrismaClient, organisationId: string): Promise<boolean> {
  let added = false;
  const sarah = await prisma.user.findFirst({ where: { organisationId, email: 'sarah.mitchell@careplusparadise.test' }, select: { id: true } });
  const author = sarah?.id ?? (await prisma.user.findFirst({ where: { organisationId }, select: { id: true } }))?.id;
  if (!author) return false;

  // A form for staff and the assignments that make it appear.
  if (!(await prisma.careForm.count({ where: { organisationId, careHomeId: null, key: STAFF_FORM_KEY } }))) {
    const category = (await prisma.careFormCategory.findFirst({ where: { organisationId, careHomeId: null, name: 'Staff', deletedAt: null } }))
      ?? (await prisma.careFormCategory.create({ data: { organisationId, name: 'Staff', sortOrder: 90 } }));
    await prisma.careForm.create({
      data: { organisationId, categoryId: category.id, key: STAFF_FORM_KEY, name: 'Staff wellbeing check-in', stage: 'ASSESSMENT', applicability: 'STAFF', status: 'PUBLISHED', version: 1, approvalRequired: false, draftDefinition: STAFF_WELLBEING_FORM as never, publishedDefinition: STAFF_WELLBEING_FORM as never, publishedAt: new Date(), publishedById: author },
    });
    added = true;
  }
  // A staff form seeded earlier was marked for residents; mark it as staff only.
  const marked = await prisma.careForm.updateMany({ where: { organisationId, key: STAFF_FORM_KEY, NOT: { applicability: 'STAFF' } }, data: { applicability: 'STAFF' } });
  if (marked.count) added = true;
  const assignments = [
    { formKey: STAFF_FORM_KEY, formName: 'Staff wellbeing check-in', audience: 'STAFF', frequency: 'WEEKLY' },
    { formKey: 'personal-care', formName: 'Personal care', audience: 'RESIDENT', frequency: 'MONTHLY' },
  ];
  for (const assignment of assignments) {
    if (await prisma.careFormAssignment.count({ where: { organisationId, formKey: assignment.formKey, audience: assignment.audience, residentId: null, staffUserId: null, deletedAt: null } })) continue;
    const form = await prisma.careForm.findFirst({ where: { organisationId, careHomeId: null, key: assignment.formKey }, select: { name: true } });
    if (!form) continue;
    await prisma.careFormAssignment.create({ data: { organisationId, formKey: assignment.formKey, formName: form.name, audience: assignment.audience, frequency: assignment.frequency, createdById: author } });
    added = true;
  }

  // Pre-employment checks: most people are fully cleared; a few show requested, out of date or an issue.
  const staff = await prisma.user.findMany({ where: { organisationId, accountStatus: { not: 'DEACTIVATED' } }, orderBy: { email: 'asc' }, select: { id: true } });
  const withChecks = new Set((await prisma.staffCheck.findMany({ where: { organisationId }, select: { userId: true }, distinct: ['userId'] })).map((row) => row.userId));
  const now = Date.now();
  const rows = staff.filter((person) => !withChecks.has(person.id)).flatMap((person, index) =>
    CHECK_TYPES.flatMap((checkType) => {
      const common = { organisationId, userId: person.id, checkType, recordedById: author };
      if (index % 7 === 3 && checkType === 'DBS') return [{ ...common, status: 'REQUESTED', completedOn: null, expiresOn: null, reference: null, note: 'Application sent, waiting for the certificate.' }];
      if (index % 7 === 5 && checkType === 'DBS') return [{ ...common, status: 'CLEARED', completedOn: new Date(now - 1200 * DAY), expiresOn: new Date(now - 30 * DAY), reference: `DBS-${100000 + index}`, note: 'Due for renewal.' }];
      if (index % 11 === 6 && checkType === 'REFERENCES') return [{ ...common, status: 'ISSUE', completedOn: new Date(now - 60 * DAY), expiresOn: null, reference: null, note: 'One referee has not replied.' }];
      if (index % 5 === 4 && checkType === 'HEALTH_DECLARATION') return [];
      return [{ ...common, status: 'CLEARED', completedOn: new Date(now - (200 + index * 9) * DAY), expiresOn: checkType === 'DBS' ? new Date(now + 700 * DAY) : checkType === 'RIGHT_TO_WORK' && index % 9 === 2 ? new Date(now + 90 * DAY) : null, reference: checkType === 'DBS' ? `DBS-${100000 + index}` : null, note: null }];
    }),
  );
  if (rows.length) {
    await prisma.staffCheck.createMany({ data: rows, skipDuplicates: true });
    added = true;
  }

  // The home's own kinds of reading, for every care home.
  if (!(await prisma.careReadingCategory.count({ where: { organisationId } }))) {
    await prisma.careReadingCategory.createMany({ data: DEMO_READING_CATEGORIES.map((row) => ({ ...row, organisationId })) });
    added = true;
  }

  // Medicine times, worked out from how each medicine is described, so the medication round has doses to show.
  const scheduled = new Set((await prisma.medicationSchedule.findMany({ where: { organisationId }, select: { medicationId: true } })).map((row) => row.medicationId));
  const medicines = await prisma.residentMedication.findMany({ where: { organisationId, stoppedAt: null } });
  const schedules = medicines.filter((medicine) => !scheduled.has(medicine.id)).map((medicine) => {
    const text = (medicine.frequency ?? '').toLowerCase();
    const asNeeded = text.includes('when needed');
    const times = asNeeded ? [] : text.includes('four times') ? ['08:00', '12:00', '17:00', '21:00'] : text.includes('twice') ? ['08:00', '20:00'] : text.includes('night') ? ['21:00'] : ['08:00'];
    return { organisationId, careHomeId: medicine.careHomeId, residentId: medicine.residentId, medicationId: medicine.id, times, isAsNeeded: asNeeded, minGapMinutes: asNeeded ? 240 : null, maxPerDay: asNeeded ? 4 : null, createdBy: { id: author, name: 'Demo data' } };
  });
  if (schedules.length) {
    await prisma.medicationSchedule.createMany({ data: schedules });
    added = true;
  }
  if (await seedMedicationSamples(prisma, organisationId, author)) added = true;
  if (await seedMedicationOversightSamples(prisma, organisationId, author)) added = true;
  return added;
}
