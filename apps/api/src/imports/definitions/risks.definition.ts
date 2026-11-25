import { RISK_CATEGORIES, inherentRiskScore, residualRiskScore, validateRiskRating } from '@growthplug-care/shared-types';
import { column, type ImportDefinition } from '../interfaces/import-definition.interface';
import { FieldCollector, canonicalName, lookupKey, parseImportDate, readDate, readEnum, readInteger, readText } from '../helpers/import-field.helper';
import { IMPORT_CREATED_BY, IMPORT_REFERENCE_PREFIXES } from '../constants/import.constants';

const EFFECTIVENESS = ['NONE', 'WEAK', 'PARTIAL', 'STRONG'] as const;
const STATUSES = ['OPEN', 'MITIGATING', 'ACCEPTED', 'CLOSED'] as const;
const normalise = (text: string) => text.trim().toUpperCase().replace(/[\s-]+/g, '_');

export const riskKey = (title: string, homeCode: string): string => `${lookupKey(homeCode)}|${lookupKey(title)}`;

export const RISKS_DEFINITION: ImportDefinition = {
  entity: 'RISKS',
  label: 'Risk register',
  description: 'Existing risks, scored with your current scoring model.',
  columns: [
    column('title', 'Risk title', true, '', 'Falls on the first-floor corridor'),
    column('careHomeCode', 'Care home code', true, '', 'OAK'),
    column('category', 'Category', true, `One of: ${RISK_CATEGORIES.join(', ')}.`, 'Health and safety'),
    column('description', 'Description', true, '', 'The flooring changes level by the east lounge.'),
    column('ownerEmail', 'Risk owner email', true, 'An existing user.', 'david.okafor@example.org'),
    column('identifiedAt', 'Date identified', true, 'YYYY-MM-DD or DD/MM/YYYY.', '2026-01-15'),
    column('likelihood', 'Likelihood', true, 'A whole number on your scale (1 to 5 by default).', '4'),
    column('impact', 'Impact', true, 'A whole number on your scale (1 to 5 by default).', '4'),
    column('existingControls', 'Existing controls', false, '', 'Handrails fitted.'),
    column('controlEffectiveness', 'Control effectiveness', false, EFFECTIVENESS.join(', ') + '. Defaults to NONE.', 'PARTIAL'),
    column('mitigationPlan', 'Mitigation plan', false, '', 'Level the threshold.'),
    column('actionOwnerEmail', 'Action owner email', false, 'An existing user.', 'ade.bello@example.org'),
    column('reviewDate', 'Next review date', true, '', '2026-09-01'),
    column('status', 'Status', false, STATUSES.join(', ') + '. Defaults to OPEN.', 'MITIGATING'),
  ],
  duplicateKey: (values) => (values['title'] && values['careHomeCode'] ? riskKey(values['title'], values['careHomeCode']) : null),
  validate(values, lookups) {
    const fields = new FieldCollector();
    fields.take(readText(values['title'], 'Risk title', { required: true, max: 160 }));
    if (!values['category']) fields.add('Category is required.');
    else if (!canonicalName(values['category'], RISK_CATEGORIES)) fields.add(`Category "${values['category']}" is not one of: ${RISK_CATEGORIES.join(', ')}.`);
    fields.take(readText(values['description'], 'Description', { required: true, max: 4000 }));
    if (!values['careHomeCode']) fields.add('Care home code is required.');
    else if (!lookups.homeIdByCode.has(lookupKey(values['careHomeCode']))) fields.add(`Care home "${values['careHomeCode']}" does not exist. Import care homes first.`);
    if (!values['ownerEmail']) fields.add('Risk owner email is required.');
    else if (!lookups.userIdByEmail.has(lookupKey(values['ownerEmail']))) fields.add(`Owner "${values['ownerEmail']}" is not a user yet.`);
    if (values['actionOwnerEmail'] && !lookups.userIdByEmail.has(lookupKey(values['actionOwnerEmail']))) fields.add(`Action owner "${values['actionOwnerEmail']}" is not a user yet.`);
    fields.take(readDate(values['identifiedAt'], 'Date identified', true));
    fields.take(readDate(values['reviewDate'], 'Next review date', true));
    fields.take(readEnum(values['controlEffectiveness'], EFFECTIVENESS, 'Control effectiveness', 'NONE'));
    fields.take(readEnum(values['status'], STATUSES, 'Status', 'OPEN'));
    const likelihood = fields.take(readInteger(values['likelihood'], 'Likelihood', { required: true }));
    const impact = fields.take(readInteger(values['impact'], 'Impact', { required: true }));
    if (likelihood != null && impact != null) fields.add(validateRiskRating(lookups.riskModel, likelihood, impact));
    return fields.errors;
  },
  async commit({ tx, lookups, nextReference }, rows) {
    const created = new Map<string, string>();
    for (const { rowId, values } of rows) {
      const likelihood = Number(values['likelihood']);
      const impact = Number(values['impact']);
      const effectiveness = normalise(values['controlEffectiveness'] || 'NONE') as (typeof EFFECTIVENESS)[number];
      const inherent = inherentRiskScore(likelihood, impact);
      const status = normalise(values['status'] || 'OPEN');
      const risk = await tx.risk.create({
        data: {
          organisationId: lookups.organisationId,
          careHomeId: lookups.homeIdByCode.get(lookupKey(values['careHomeCode'])) as string,
          reference: await nextReference(IMPORT_REFERENCE_PREFIXES.risk),
          title: values['title'],
          category: canonicalName(values['category'], RISK_CATEGORIES) as string,
          description: values['description'],
          ownerId: lookups.userIdByEmail.get(lookupKey(values['ownerEmail'])) as string,
          identifiedAt: parseImportDate(values['identifiedAt']) as Date,
          likelihood,
          impact,
          inherentScore: inherent,
          existingControls: values['existingControls'] || null,
          controlEffectiveness: effectiveness,
          residualScore: residualRiskScore(inherent, effectiveness, lookups.riskModel),
          mitigationPlan: values['mitigationPlan'] || null,
          actionOwnerId: values['actionOwnerEmail'] ? lookups.userIdByEmail.get(lookupKey(values['actionOwnerEmail'])) : null,
          reviewDate: parseImportDate(values['reviewDate']) as Date,
          status: status as never,
          closedAt: status === 'CLOSED' ? new Date() : null,
          createdBy: IMPORT_CREATED_BY,
        },
      });
      created.set(rowId, risk.id);
    }
    return created;
  },
};
