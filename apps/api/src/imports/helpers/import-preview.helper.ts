import type { ImportEntity } from '@growthplug-care/shared-types';
import type { ImportLookups, ImportValues } from '../interfaces/import-definition.interface';
import { lookupKey, readList } from './import-field.helper';

export interface RowDescription {
  summary: string;
  notes: string[];
}

const homeLabel = (values: ImportValues) => (values['careHomeCode'] ? ` at ${values['careHomeCode'].toUpperCase()}` : '');

/**
 * One plain sentence about what a valid row would create. Sensitive text such as complainant names and
 * descriptions is never repeated here: records are named by their dates, homes and categories.
 */
export function describeRow(entity: ImportEntity, values: ImportValues, lookups: ImportLookups, templateQuestionCounts: Map<string, number>): RowDescription {
  const notes: string[] = [];
  switch (entity) {
    case 'REGIONS':
      return { summary: `Create region "${values['name']}" (${values['code'].toUpperCase()}).`, notes };
    case 'CARE_HOMES':
      if (values['managerEmail']) notes.push(`${values['managerEmail']} becomes the home manager.`);
      return { summary: `Create care home "${values['name']}" (${values['code'].toUpperCase()})${values['regionCode'] ? ` in region ${values['regionCode'].toUpperCase()}` : ''}.`, notes };
    case 'USERS':
      notes.push('Created as an invited account with no password. No email is sent until you invite them from People.');
      return { summary: `Create ${values['firstName']} ${values['lastName']} (${values['email'].toLowerCase()}) as ${values['roleKey']}, scope ${values['scope'].toUpperCase().replace(/[\s-]+/g, '_')}${values['scopeCode'] ? ` ${values['scopeCode'].toUpperCase()}` : ''}.`, notes };
    case 'COMPLIANCE': {
      const codes = readList(values['careHomeCodes']);
      notes.push(codes.length ? `Assigned to ${codes.length} care ${codes.length === 1 ? 'home' : 'homes'} (${codes.join(', ')}).` : `Assigned to every care home (${new Set(lookups.homeIdByCode.values()).size} found).`);
      return { summary: `Create requirement "${values['title']}" in category ${values['category']}.`, notes };
    }
    case 'AUDIT_TEMPLATES': {
      const count = templateQuestionCounts.get(lookupKey(values['templateCode'])) ?? 1;
      return { summary: `Add question to template ${values['templateCode'].toUpperCase()} "${values['templateName']}" (${count} ${count === 1 ? 'question' : 'questions'} in the file).`, notes };
    }
    case 'ACTIONS':
      return { summary: `Create corrective action "${values['title']}"${homeLabel(values)}.`, notes };
    case 'RISKS':
      return { summary: `Create risk "${values['title']}"${homeLabel(values)}.`, notes };
    case 'INCIDENTS':
      notes.push('Historical record: no escalation, tasks or notifications are created.');
      return { summary: `Create incident "${values['title']}"${homeLabel(values)} dated ${values['incidentAt']}.`, notes };
    case 'COMPLAINTS':
      return { summary: `Create complaint received ${values['receivedAt']}${homeLabel(values)}, category ${values['category']}.`, notes };
    case 'DOCUMENTS':
      notes.push(values['fileName'] ? `File "${values['fileName']}" is attached afterwards from this import's Attach files step.` : 'No file name given, so a file must be added from the document page.');
      return { summary: `Create document "${values['title']}"${values['careHomeCode'] ? ` for ${values['careHomeCode'].toUpperCase()}` : ' for the whole organisation'}.`, notes };
    case 'TRAINING': {
      if (!lookups.courseByCode.has(lookupKey(values['courseCode']))) notes.push(`Course ${values['courseCode'].toUpperCase()} is created first.`);
      return { summary: `Record ${values['courseCode'].toUpperCase()} completed ${values['completedAt']} for ${values['userEmail'].toLowerCase()}.`, notes };
    }
  }
}

/** For audit templates: how many rows (questions) each template code has among the valid rows. */
export function countTemplateQuestions(validValues: ImportValues[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const values of validValues) {
    const key = lookupKey(values['templateCode'] ?? '');
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/** Categories and courses the valid rows mention that do not exist yet, so they would be created. */
export function newReferenceData(entity: ImportEntity, validValues: ImportValues[], lookups: ImportLookups): string[] {
  const found = new Map<string, string>();
  const add = (kind: string, name: string | undefined, known: Map<string, unknown>) => {
    if (!name) return;
    const key = lookupKey(name);
    if (!known.has(key) && !found.has(`${kind}|${key}`)) found.set(`${kind}|${key}`, `${kind}: ${name}`);
  };
  for (const values of validValues) {
    if (entity === 'COMPLIANCE') add('Compliance category', values['category'], lookups.complianceCategoryIdByName);
    if (entity === 'INCIDENTS') add('Incident category', values['category'], lookups.incidentCategoryIdByName);
    if (entity === 'DOCUMENTS') add('Document category', values['category'], lookups.documentCategoryIdByName);
    if (entity === 'TRAINING' && values['courseCode'] && !lookups.courseByCode.has(lookupKey(values['courseCode']))) {
      found.set(`course|${lookupKey(values['courseCode'])}`, `Training course: ${values['courseCode'].toUpperCase()}${values['courseName'] ? ` (${values['courseName']})` : ''}`);
    }
  }
  return [...found.values()].sort();
}
