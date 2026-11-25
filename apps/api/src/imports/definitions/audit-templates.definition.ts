import { column, type ImportDefinition, type ImportValues } from '../interfaces/import-definition.interface';
import { FieldCollector, lookupKey, readBoolean, readEnum, readInteger, readText } from '../helpers/import-field.helper';
import { IMPORT_CREATED_BY } from '../constants/import.constants';

const ANSWER_TYPES = ['YES_NO', 'COMPLIANT_NON_COMPLIANT', 'PASS_FAIL', 'YES_NO_NA', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'NUMBER', 'TEXT', 'DATE', 'FILE', 'RATING_SCALE', 'SIGNATURE'] as const;
const CHOICE_TYPES = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE'];
const TEMPLATE_STATUSES = ['DRAFT', 'PUBLISHED'] as const;
const normalise = (text: string) => text.trim().toUpperCase().replace(/[\s-]+/g, '_');

export const auditTemplateKey = (code: string): string => lookupKey(code);

/** "Yes:100|Partly:50|No:0" becomes choices with a score of 0 to 100 each. Null when the text is not in that shape. */
export function parseChoiceOptions(text: string): Array<{ label: string; score: number }> | null {
  const options = text.split('|').map((part) => part.trim()).filter(Boolean).map((part) => {
    const at = part.lastIndexOf(':');
    const label = (at > 0 ? part.slice(0, at) : part).trim();
    const score = at > 0 ? Number(part.slice(at + 1)) : 100;
    return { label, score };
  });
  if (options.length < 2 || options.some((option) => !option.label || !Number.isFinite(option.score) || option.score < 0 || option.score > 100)) return null;
  return options;
}

/** One row per question. Rows with the same template code form one template. */
export const AUDIT_TEMPLATES_DEFINITION: ImportDefinition = {
  entity: 'AUDIT_TEMPLATES',
  label: 'Audit templates',
  description: 'Templates in a flat layout: one row per question, rows sharing a template code make one template. Imported as drafts unless you say otherwise.',
  columns: [
    column('templateCode', 'Template code', true, 'Groups the rows of one template.', 'IPC-MONTHLY'),
    column('templateName', 'Template name', true, 'Repeat on every row of the template.', 'Monthly infection control audit'),
    column('category', 'Template category', false, '', 'Infection control'),
    column('description', 'Template description', false, '', 'Walk-round checklist.'),
    column('passMark', 'Pass mark', false, 'Percent from 1 to 100. Defaults to 80.', '85'),
    column('templateStatus', 'Template status', false, 'DRAFT or PUBLISHED. Defaults to DRAFT so it can be checked first.', 'DRAFT'),
    column('section', 'Section', true, 'Sections appear in the order they first show in the file.', 'Hand hygiene'),
    column('questionText', 'Question', true, '', 'Is hand gel available at every entrance?'),
    column('answerType', 'Answer type', true, ANSWER_TYPES.join(', ') + '.', 'YES_NO'),
    column('weight', 'Weight', false, 'Whole number from 1 to 10. Defaults to 1.', '2'),
    column('critical', 'Critical question', false, 'yes or no. A failed critical question fails the audit.', 'no'),
    column('required', 'Answer required', false, 'yes or no. Defaults to yes.', 'yes'),
    column('evidenceRequired', 'Evidence required', false, 'yes or no.', 'no'),
    column('guidance', 'Guidance', false, 'Help shown to the auditor.', 'Check each entrance.'),
    column('options', 'Choices', false, 'For choice questions: Label:score separated by | (score 0 to 100).', 'Yes:100|Partly:50|No:0'),
  ],
  // Several rows share a template, so duplicates are checked against existing templates in validate and across rows below.
  duplicateKey: () => null,
  validate(values, lookups) {
    const fields = new FieldCollector();
    fields.take(readText(values['templateName'], 'Template name', { required: true, max: 160 }));
    if (!values['templateCode']) fields.add('Template code is required.');
    else if (lookups.existingKeys.AUDIT_TEMPLATES.has(auditTemplateKey(values['templateCode']))) fields.add(`A template with code "${values['templateCode']}" already exists.`);
    fields.take(readText(values['section'], 'Section', { required: true, max: 160 }));
    fields.take(readText(values['questionText'], 'Question', { required: true, max: 500 }));
    const type = fields.take(readEnum(values['answerType'], ANSWER_TYPES, 'Answer type'));
    if (type && CHOICE_TYPES.includes(type) && !parseChoiceOptions(values['options'] ?? '')) fields.add('Choice questions need at least two choices written as Label:score separated by |.');
    fields.take(readInteger(values['passMark'], 'Pass mark', { min: 1, max: 100 }));
    fields.take(readInteger(values['weight'], 'Weight', { min: 1, max: 10 }));
    fields.take(readEnum(values['templateStatus'], TEMPLATE_STATUSES, 'Template status', 'DRAFT'));
    for (const [key, label] of [['critical', 'Critical question'], ['required', 'Answer required'], ['evidenceRequired', 'Evidence required']] as const) fields.take(readBoolean(values[key], label));
    return fields.errors;
  },
  validateAcrossRows(rows: ImportValues[]) {
    const firstByCode = new Map<string, ImportValues>();
    return rows.map((row) => {
      const code = auditTemplateKey(row['templateCode'] ?? '');
      if (!code) return [];
      const first = firstByCode.get(code);
      if (!first) {
        firstByCode.set(code, row);
        return [];
      }
      const errors: string[] = [];
      if (lookupKey(first['templateName'] ?? '') !== lookupKey(row['templateName'] ?? '')) errors.push(`Template name differs from the first row for "${row['templateCode']}".`);
      if ((first['passMark'] ?? '') !== (row['passMark'] ?? '')) errors.push(`Pass mark differs from the first row for "${row['templateCode']}".`);
      return errors;
    });
  },
  async commit({ tx, lookups }, rows) {
    const created = new Map<string, string>();
    const groups = new Map<string, typeof rows>();
    for (const row of rows) groups.set(auditTemplateKey(row.values['templateCode']), [...(groups.get(auditTemplateKey(row.values['templateCode'])) ?? []), row]);
    for (const group of groups.values()) {
      const head = group[0].values;
      const published = normalise(head['templateStatus'] || 'DRAFT') === 'PUBLISHED';
      const template = await tx.auditTemplate.create({
        data: {
          organisationId: lookups.organisationId,
          code: head['templateCode'].toUpperCase(),
          name: head['templateName'],
          description: head['description'] || null,
          category: head['category'] || null,
          passMark: Number(head['passMark'] || 80),
          status: published ? 'PUBLISHED' : 'DRAFT',
          publishedAt: published ? new Date() : null,
          publishedById: published ? lookups.importerId : null,
          createdBy: IMPORT_CREATED_BY,
        },
      });
      const sectionIds = new Map<string, string>();
      let questionOrder = 0;
      for (const { rowId, values } of group) {
        const sectionKey = lookupKey(values['section']);
        if (!sectionIds.has(sectionKey)) sectionIds.set(sectionKey, (await tx.auditSection.create({ data: { templateId: template.id, title: values['section'], sortOrder: sectionIds.size } })).id);
        const type = normalise(values['answerType']);
        await tx.auditQuestion.create({
          data: {
            templateId: template.id,
            sectionId: sectionIds.get(sectionKey) as string,
            text: values['questionText'],
            guidance: values['guidance'] || null,
            answerType: type as never,
            required: (readBoolean(values['required'], 'required', true) as { value: boolean }).value,
            weight: Number(values['weight'] || 1),
            isCritical: (readBoolean(values['critical'], 'critical') as { value: boolean }).value,
            evidenceRequired: (readBoolean(values['evidenceRequired'], 'evidenceRequired') as { value: boolean }).value,
            options: CHOICE_TYPES.includes(type) ? parseChoiceOptions(values['options']) ?? undefined : undefined,
            sortOrder: questionOrder++,
          },
        });
        created.set(rowId, template.id);
      }
    }
    return created;
  },
};
