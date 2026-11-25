import { column, type ImportDefinition } from '../interfaces/import-definition.interface';
import { FieldCollector, lookupKey, parseImportDate, readDate, readEnum, readList, readText } from '../helpers/import-field.helper';
import { IMPORT_CREATED_BY, IMPORT_REFERENCE_PREFIXES } from '../constants/import.constants';

const SOURCES = ['CQC', 'LEGISLATION', 'INTERNAL_POLICY', 'CONTRACTUAL', 'OTHER'] as const;
const APPLICABILITY = ['ORGANISATION', 'REGION', 'CARE_HOME', 'DEPARTMENT'] as const;
const FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'ANNUALLY', 'AD_HOC'] as const;
const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
const STATUSES = ['NOT_ASSESSED', 'COMPLIANT', 'PARTIALLY_COMPLIANT', 'NON_COMPLIANT', 'NOT_APPLICABLE', 'EXPIRED'] as const;
const normalise = (text: string) => text.trim().toUpperCase().replace(/[\s-]+/g, '_');

export const complianceKey = (title: string): string => lookupKey(title);

export const COMPLIANCE_DEFINITION: ImportDefinition = {
  entity: 'COMPLIANCE',
  label: 'Compliance register',
  description: 'Requirements and how each home currently stands. One row per requirement.',
  columns: [
    column('title', 'Requirement title', true, 'What must be met.', 'Fire risk assessment reviewed'),
    column('category', 'Category', true, 'Created if it does not exist.', 'Health and safety'),
    column('requirementReference', 'Standard reference', false, 'For example a regulation number.', 'Reg 12'),
    column('description', 'Description', false, '', 'Annual review by a competent person.'),
    column('source', 'Source', false, SOURCES.join(', ') + '. Defaults to INTERNAL_POLICY.', 'CQC'),
    column('applicability', 'Applies to', false, APPLICABILITY.join(', ') + '. Defaults to CARE_HOME.', 'CARE_HOME'),
    column('frequency', 'Review frequency', false, FREQUENCIES.join(', ') + '. Defaults to MONTHLY.', 'ANNUALLY'),
    column('effectiveDate', 'Effective date', true, 'YYYY-MM-DD or DD/MM/YYYY.', '2026-01-01'),
    column('evidenceRequired', 'Evidence required', false, 'What proves it.', 'Signed assessment'),
    column('riskLevel', 'Risk level', false, RISK_LEVELS.join(', ') + '. Defaults to MEDIUM.', 'HIGH'),
    column('ownerEmail', 'Owner email', false, 'An existing user.', 'kemi.brown@example.org'),
    column('careHomeCodes', 'Care home codes', false, 'Codes separated by semicolons. Blank means every care home.', 'OAK;WIL'),
    column('status', 'Current status', false, STATUSES.join(', ') + '. Defaults to NOT_ASSESSED.', 'COMPLIANT'),
    column('lastReviewedAt', 'Last reviewed', false, 'Date of the last review.', '2026-02-10'),
    column('nextReviewDate', 'Next review', false, 'Date the next review is due.', '2027-02-10'),
  ],
  duplicateKey: (values) => (values['title'] ? complianceKey(values['title']) : null),
  validate(values, lookups) {
    const fields = new FieldCollector();
    fields.take(readText(values['title'], 'Requirement title', { required: true, max: 200 }));
    fields.take(readText(values['category'], 'Category', { required: true, max: 120 }));
    fields.take(readEnum(values['source'], SOURCES, 'Source', 'INTERNAL_POLICY'));
    fields.take(readEnum(values['applicability'], APPLICABILITY, 'Applies to', 'CARE_HOME'));
    fields.take(readEnum(values['frequency'], FREQUENCIES, 'Review frequency', 'MONTHLY'));
    fields.take(readEnum(values['riskLevel'], RISK_LEVELS, 'Risk level', 'MEDIUM'));
    fields.take(readEnum(values['status'], STATUSES, 'Current status', 'NOT_ASSESSED'));
    fields.take(readDate(values['effectiveDate'], 'Effective date', true));
    fields.take(readDate(values['lastReviewedAt'], 'Last reviewed', false));
    fields.take(readDate(values['nextReviewDate'], 'Next review', false));
    if (values['ownerEmail'] && !lookups.userIdByEmail.has(lookupKey(values['ownerEmail']))) fields.add(`Owner "${values['ownerEmail']}" is not a user yet.`);
    for (const code of readList(values['careHomeCodes'])) if (!lookups.homeIdByCode.has(lookupKey(code))) fields.add(`Care home "${code}" does not exist. Import care homes first.`);
    return fields.errors;
  },
  async commit({ tx, lookups, nextReference }, rows) {
    const created = new Map<string, string>();
    for (const { rowId, values } of rows) {
      const categoryName = values['category'];
      let categoryId = lookups.complianceCategoryIdByName.get(lookupKey(categoryName));
      if (!categoryId) {
        categoryId = (await tx.complianceCategory.create({ data: { organisationId: lookups.organisationId, name: categoryName, createdBy: IMPORT_CREATED_BY } })).id;
        lookups.complianceCategoryIdByName.set(lookupKey(categoryName), categoryId);
      }
      const ownerId = values['ownerEmail'] ? lookups.userIdByEmail.get(lookupKey(values['ownerEmail'])) : null;
      const requirement = await tx.complianceRequirement.create({
        data: {
          organisationId: lookups.organisationId,
          reference: await nextReference(IMPORT_REFERENCE_PREFIXES.compliance),
          title: values['title'],
          requirementReference: values['requirementReference'] || null,
          categoryId,
          description: values['description'] || null,
          source: (normalise(values['source'] || 'INTERNAL_POLICY')) as never,
          applicability: normalise(values['applicability'] || 'CARE_HOME') as never,
          frequency: normalise(values['frequency'] || 'MONTHLY') as never,
          effectiveDate: parseImportDate(values['effectiveDate']) as Date,
          evidenceRequired: values['evidenceRequired'] || null,
          riskLevel: normalise(values['riskLevel'] || 'MEDIUM') as never,
          ownerId,
          createdBy: IMPORT_CREATED_BY,
        },
      });
      const codes = readList(values['careHomeCodes']);
      const homeIds = codes.length ? codes.map((code) => lookups.homeIdByCode.get(lookupKey(code)) as string) : [...lookups.homeIdByCode.values()];
      const status = normalise(values['status'] || 'NOT_ASSESSED') as never;
      for (const careHomeId of new Set(homeIds)) {
        await tx.complianceAssignment.create({
          data: {
            organisationId: lookups.organisationId,
            requirementId: requirement.id,
            careHomeId,
            ownerId,
            status,
            lastReviewedAt: values['lastReviewedAt'] ? parseImportDate(values['lastReviewedAt']) : null,
            nextReviewDate: values['nextReviewDate'] ? parseImportDate(values['nextReviewDate']) : null,
            createdBy: IMPORT_CREATED_BY,
          },
        });
      }
      created.set(rowId, requirement.id);
    }
    return created;
  },
};
