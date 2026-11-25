import { expiryFor } from '@growthplug-care/shared-types';
import { column, type ImportDefinition } from '../interfaces/import-definition.interface';
import { FieldCollector, dayKey, lookupKey, parseImportDate, readDate, readEmail, readInteger } from '../helpers/import-field.helper';

export const trainingKey = (email: string, courseCode: string, completedAt: Date | null): string => `${lookupKey(email)}|${lookupKey(courseCode)}|${dayKey(completedAt)}`;

export const TRAINING_DEFINITION: ImportDefinition = {
  entity: 'TRAINING',
  label: 'Training records',
  description: 'Completed training. A course is created from the code and name the first time it is seen.',
  columns: [
    column('userEmail', 'Person email', true, 'An existing user.', 'ade.bello@example.org'),
    column('courseCode', 'Course code', true, '', 'MOVING-HANDLING'),
    column('courseName', 'Course name', false, 'Needed when the course does not exist yet.', 'Moving and handling'),
    column('validityMonths', 'Valid for (months)', false, 'Used when the course is created and when no expiry date is given.', '12'),
    column('completedAt', 'Completed on', true, 'YYYY-MM-DD or DD/MM/YYYY.', '2026-03-05'),
    column('expiresAt', 'Expires on', false, 'Worked out from the course when blank.', '2027-03-05'),
    column('score', 'Score', false, '0 to 100.', '92'),
    column('certificateReference', 'Certificate reference', false, '', 'CERT-88121'),
  ],
  duplicateKey(values) {
    const at = values['completedAt'] ? parseImportDate(values['completedAt']) : null;
    return values['userEmail'] && values['courseCode'] && at ? trainingKey(values['userEmail'], values['courseCode'], at) : null;
  },
  validate(values, lookups) {
    const fields = new FieldCollector();
    fields.take(readEmail(values['userEmail'], 'Person email', true));
    if (values['userEmail'] && !lookups.userIdByEmail.has(lookupKey(values['userEmail']))) fields.add(`"${values['userEmail']}" is not a user yet. Import people first.`);
    if (!values['courseCode']) fields.add('Course code is required.');
    else if (!lookups.courseByCode.has(lookupKey(values['courseCode'])) && !values['courseName']) fields.add(`Course "${values['courseCode']}" does not exist, so a course name is needed to create it.`);
    fields.take(readDate(values['completedAt'], 'Completed on', true));
    fields.take(readDate(values['expiresAt'], 'Expires on', false));
    fields.take(readInteger(values['validityMonths'], 'Valid for (months)', { min: 1, max: 120 }));
    fields.take(readInteger(values['score'], 'Score', { min: 0, max: 100 }));
    return fields.errors;
  },
  async commit({ tx, lookups }, rows) {
    const created = new Map<string, string>();
    for (const { rowId, values } of rows) {
      const code = lookupKey(values['courseCode']);
      let course = lookups.courseByCode.get(code);
      if (!course) {
        const validityMonths = values['validityMonths'] ? Number(values['validityMonths']) : null;
        const row = await tx.trainingCourse.create({
          data: { organisationId: lookups.organisationId, code: values['courseCode'].toUpperCase(), name: values['courseName'], validityMonths, source: 'IMPORT', audience: {}, createdBy: { id: 'import', name: 'Data import' } },
        });
        course = { id: row.id, validityMonths };
        lookups.courseByCode.set(code, course);
      }
      const completedAt = parseImportDate(values['completedAt']) as Date;
      const validity = values['validityMonths'] ? Number(values['validityMonths']) : course.validityMonths;
      const record = await tx.trainingRecord.create({
        data: {
          organisationId: lookups.organisationId,
          userId: lookups.userIdByEmail.get(lookupKey(values['userEmail'])) as string,
          courseId: course.id,
          completedAt,
          expiresAt: values['expiresAt'] ? parseImportDate(values['expiresAt']) : expiryFor(completedAt, validity),
          score: values['score'] ? Number(values['score']) : null,
          externalReference: values['certificateReference'] || null,
          source: 'IMPORT',
          recordedById: lookups.importerId,
        },
      });
      created.set(rowId, record.id);
    }
    return created;
  },
};
