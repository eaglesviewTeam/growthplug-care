import { column, type ImportDefinition } from '../interfaces/import-definition.interface';
import { FieldCollector, lookupKey, parseImportDate, readBoolean, readDate, readEnum, readText } from '../helpers/import-field.helper';
import { IMPORT_CREATED_BY, IMPORT_REFERENCE_PREFIXES } from '../constants/import.constants';

const KINDS = ['POLICY', 'PROCEDURE', 'CERTIFICATE', 'FORM', 'GUIDANCE', 'OTHER'] as const;
const CONFIDENTIALITY = ['GENERAL', 'RESTRICTED', 'CONFIDENTIAL'] as const;
/** A document cannot arrive part-way through approval, so submitted is not offered. */
const STATUSES = ['DRAFT', 'APPROVED', 'PUBLISHED', 'REVIEW_DUE', 'SUPERSEDED', 'ARCHIVED'] as const;
const normalise = (text: string) => text.trim().toUpperCase().replace(/[\s-]+/g, '_');

export const documentKey = (title: string, homeCode: string): string => `${lookupKey(homeCode || '*')}|${lookupKey(title)}`;

export const DOCUMENTS_DEFINITION: ImportDefinition = {
  entity: 'DOCUMENTS',
  label: 'Policies and documents',
  description: 'Document details only. Files are attached afterwards from the document page. No staff acknowledgements are requested.',
  columns: [
    column('title', 'Title', true, '', 'Medication policy'),
    column('kind', 'Type', false, KINDS.join(', ') + '. Defaults to POLICY.', 'POLICY'),
    column('category', 'Category', true, 'Created if it does not exist.', 'Medicines'),
    column('description', 'Description', false, '', 'How medicines are ordered, stored and given.'),
    column('careHomeCode', 'Care home code', false, 'Leave blank for the whole organisation.', ''),
    column('ownerEmail', 'Owner email', false, 'An existing user. Defaults to the person importing.', 'kemi.brown@example.org'),
    column('confidentiality', 'Confidentiality', false, CONFIDENTIALITY.join(', ') + '. Defaults to GENERAL.', 'GENERAL'),
    column('versionLabel', 'Version', false, 'Defaults to 1.0.', '2.1'),
    column('status', 'Status', false, STATUSES.join(', ') + '. Defaults to PUBLISHED.', 'PUBLISHED'),
    column('effectiveDate', 'Effective date', false, 'Needed for PUBLISHED.', '2026-01-01'),
    column('reviewDate', 'Review date', false, '', '2027-01-01'),
    column('expiryDate', 'Expiry date', false, 'For certificates.', ''),
    column('fileName', 'File name', false, 'The file to attach later.', 'medication-policy-v2-1.pdf'),
    column('requiresAcknowledgement', 'Needs staff acknowledgement', false, 'yes or no. Recorded for later; nobody is asked now.', 'yes'),
  ],
  duplicateKey: (values) => (values['title'] ? documentKey(values['title'], values['careHomeCode'] ?? '') : null),
  validate(values, lookups) {
    const fields = new FieldCollector();
    fields.take(readText(values['title'], 'Title', { required: true, max: 200 }));
    fields.take(readText(values['category'], 'Category', { required: true, max: 120 }));
    fields.take(readEnum(values['kind'], KINDS, 'Type', 'POLICY'));
    fields.take(readEnum(values['confidentiality'], CONFIDENTIALITY, 'Confidentiality', 'GENERAL'));
    const status = fields.take(readEnum(values['status'], STATUSES, 'Status', 'PUBLISHED'));
    const effective = fields.take(readDate(values['effectiveDate'], 'Effective date', false));
    fields.take(readDate(values['reviewDate'], 'Review date', false));
    fields.take(readDate(values['expiryDate'], 'Expiry date', false));
    fields.take(readBoolean(values['requiresAcknowledgement'], 'Needs staff acknowledgement'));
    if (status === 'PUBLISHED' && !effective) fields.add('An effective date is needed for a published document.');
    if (values['careHomeCode'] && !lookups.homeIdByCode.has(lookupKey(values['careHomeCode']))) fields.add(`Care home "${values['careHomeCode']}" does not exist. Import care homes first.`);
    if (values['ownerEmail'] && !lookups.userIdByEmail.has(lookupKey(values['ownerEmail']))) fields.add(`Owner "${values['ownerEmail']}" is not a user yet.`);
    return fields.errors;
  },
  async commit({ tx, lookups, nextReference }, rows) {
    const created = new Map<string, string>();
    for (const { rowId, values } of rows) {
      let categoryId = lookups.documentCategoryIdByName.get(lookupKey(values['category']));
      if (!categoryId) {
        categoryId = (await tx.documentCategory.create({ data: { organisationId: lookups.organisationId, name: values['category'], createdBy: IMPORT_CREATED_BY } })).id;
        lookups.documentCategoryIdByName.set(lookupKey(values['category']), categoryId);
      }
      const status = normalise(values['status'] || 'PUBLISHED') as never;
      const published = status === 'PUBLISHED' || status === 'REVIEW_DUE';
      const effectiveDate = values['effectiveDate'] ? parseImportDate(values['effectiveDate']) : null;
      const ownerId = values['ownerEmail'] ? (lookups.userIdByEmail.get(lookupKey(values['ownerEmail'])) as string) : lookups.importerId;
      const document = await tx.document.create({
        data: {
          organisationId: lookups.organisationId,
          careHomeId: values['careHomeCode'] ? lookups.homeIdByCode.get(lookupKey(values['careHomeCode'])) : null,
          reference: await nextReference(IMPORT_REFERENCE_PREFIXES.document),
          kind: normalise(values['kind'] || 'POLICY') as never,
          categoryId,
          title: values['title'],
          description: values['description'] || null,
          ownerId,
          confidentiality: normalise(values['confidentiality'] || 'GENERAL') as never,
          status,
          requiresAcknowledgement: (readBoolean(values['requiresAcknowledgement'], 'x') as { value: boolean }).value,
          createdBy: IMPORT_CREATED_BY,
        },
      });
      const version = await tx.documentVersion.create({
        data: {
          organisationId: lookups.organisationId,
          documentId: document.id,
          versionNumber: 1,
          versionLabel: values['versionLabel'] || '1.0',
          status,
          fileName: values['fileName'] || null,
          effectiveDate,
          reviewDate: values['reviewDate'] ? parseImportDate(values['reviewDate']) : null,
          expiryDate: values['expiryDate'] ? parseImportDate(values['expiryDate']) : null,
          approvedById: status === 'DRAFT' ? null : ownerId,
          approvedAt: status === 'DRAFT' ? null : (effectiveDate ?? new Date()),
          publishedById: published ? ownerId : null,
          publishedAt: published ? (effectiveDate ?? new Date()) : null,
          createdById: lookups.importerId,
        },
      });
      if (published) await tx.document.update({ where: { id: document.id }, data: { currentVersionId: version.id } });
      created.set(rowId, document.id);
    }
    return created;
  },
};
