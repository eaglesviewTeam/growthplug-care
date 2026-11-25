import { DEFAULT_RISK_SCORING_MODEL, IMPORT_ENTITIES } from '@growthplug-care/shared-types';
import type { ImportEntity } from '@growthplug-care/shared-types';
import type { ImportLookups } from '../interfaces/import-definition.interface';
import { IMPORT_DEFINITIONS } from '.';
import { auditTemplateKey, parseChoiceOptions } from './audit-templates.definition';

function lookups(): ImportLookups {
  const keys = Object.fromEntries(IMPORT_ENTITIES.map((entity) => [entity, new Set<string>()])) as Record<ImportEntity, Set<string>>;
  return {
    organisationId: 'org',
    importerId: 'me',
    regionIdByCode: new Map([['se', 'r1']]),
    homeIdByCode: new Map([['oak', 'h1']]),
    userIdByEmail: new Map([['ade@example.org', 'u1']]),
    roleIdByKey: new Map([['staff_member', 'role1'], ['organisation_administrator', 'role2']]),
    departmentIdByName: new Map(),
    complianceCategoryIdByName: new Map(),
    incidentCategoryIdByName: new Map(),
    documentCategoryIdByName: new Map(),
    courseByCode: new Map([['cpr', { id: 'c1', validityMonths: 12 }]]),
    existingKeys: keys,
    riskModel: DEFAULT_RISK_SCORING_MODEL,
  };
}
const validate = (entity: ImportEntity, values: Record<string, string>, context = lookups()) => IMPORT_DEFINITIONS[entity].validate({ ...blank(entity), ...values }, context);
const blank = (entity: ImportEntity) => Object.fromEntries(IMPORT_DEFINITIONS[entity].columns.map((column) => [column.key, '']));

describe('every entity has a template and a definition', () => {
  it.each(IMPORT_ENTITIES)('%s', (entity) => {
    const definition = IMPORT_DEFINITIONS[entity];
    expect(definition.columns.length).toBeGreaterThan(1);
    expect(new Set(definition.columns.map((column) => column.key)).size).toBe(definition.columns.length);
    expect(definition.columns.some((column) => column.required)).toBe(true);
    expect(validate(entity, {})).not.toEqual([]);
  });
});

describe('regions and homes', () => {
  it('accepts a good region and rejects a bad code', () => {
    expect(validate('REGIONS', { name: 'South East', code: 'SE' })).toEqual([]);
    expect(validate('REGIONS', { name: 'South East', code: 'S E!' })).toHaveLength(1);
  });
  it('builds duplicate keys ignoring case', () => expect(IMPORT_DEFINITIONS.REGIONS.duplicateKey({ code: 'SE' })).toBe(IMPORT_DEFINITIONS.REGIONS.duplicateKey({ code: 'se' })));
  it('needs the region to exist first', () => {
    expect(validate('CARE_HOMES', { name: 'Oak', code: 'OAK', regionCode: 'NW' }).join(' ')).toContain('Import regions first');
    expect(validate('CARE_HOMES', { name: 'Oak', code: 'OAK', regionCode: 'SE', registeredBeds: '40' })).toEqual([]);
  });
});

describe('people', () => {
  const person = { email: 'new@example.org', firstName: 'Ann', lastName: 'Lee', roleKey: 'staff_member', scope: 'CARE_HOME', scopeCode: 'OAK' };
  it('accepts a staff member scoped to a home', () => expect(validate('USERS', person)).toEqual([]));
  it('refuses administrators and unknown homes', () => {
    expect(validate('USERS', { ...person, roleKey: 'organisation_administrator' }).join(' ')).toContain('Administrators cannot be imported');
    expect(validate('USERS', { ...person, scopeCode: 'XYZ' }).join(' ')).toContain('does not exist');
  });
  it('needs a code for region and home scopes', () => expect(validate('USERS', { ...person, scopeCode: '' }).join(' ')).toContain('Home code is required'));
});

describe('records that point at homes and people', () => {
  it('actions need an owner once work is assigned', () => {
    const action = { title: 'Fix it', careHomeCode: 'OAK', dueDate: '2026-06-30' };
    expect(validate('ACTIONS', action)).toEqual([]);
    expect(validate('ACTIONS', { ...action, status: 'IN_PROGRESS' }).join(' ')).toContain('owner is needed');
  });
  it('risks are scored against the scale', () => {
    const risk = { title: 'Falls', careHomeCode: 'OAK', category: 'Health and safety', description: 'x', ownerEmail: 'ade@example.org', identifiedAt: '2026-01-01', reviewDate: '2026-09-01', likelihood: '4', impact: '4' };
    expect(validate('RISKS', risk)).toEqual([]);
    expect(validate('RISKS', { ...risk, likelihood: '9' }).join(' ')).toContain('Likelihood must be');
    expect(validate('RISKS', { ...risk, category: 'Whatever' }).join(' ')).toContain('is not one of');
  });
  it('historical incidents cannot be in the future or reported before they happened', () => {
    const incident = { title: 'Fall', careHomeCode: 'OAK', category: 'Falls', description: 'x', incidentAt: '2026-02-03 07:45', status: 'REPORTED' };
    expect(validate('INCIDENTS', incident)).toEqual([]);
    expect(validate('INCIDENTS', { ...incident, incidentAt: '2999-01-01' }).join(' ')).toContain('future');
    expect(validate('INCIDENTS', { ...incident, reportedAt: '2026-02-01' }).join(' ')).toContain('before it happened');
    expect(validate('INCIDENTS', { ...incident, status: 'CLOSED' }).join(' ')).toContain('investigator is needed');
  });
  it('complaints need the facts that their status implies', () => {
    const complaint = { careHomeCode: 'OAK', category: 'Food and nutrition', receivedAt: '2026-04-02', complainantName: 'A B', description: 'x' };
    expect(validate('COMPLAINTS', complaint)).toEqual([]);
    const closed = validate('COMPLAINTS', { ...complaint, status: 'CLOSED' }).join(' ');
    expect(closed).toContain('acknowledged date');
    expect(closed).toContain('handler');
    expect(closed).toContain('resolution');
    expect(closed).toContain('outcome');
  });
  it('documents need an effective date to be published', () => {
    expect(validate('DOCUMENTS', { title: 'Policy', category: 'Medicines' }).join(' ')).toContain('effective date');
    expect(validate('DOCUMENTS', { title: 'Policy', category: 'Medicines', status: 'DRAFT' })).toEqual([]);
  });
  it('training creates a course only when it has a name', () => {
    const record = { userEmail: 'ade@example.org', courseCode: 'FIRE', completedAt: '2026-03-05' };
    expect(validate('TRAINING', record).join(' ')).toContain('course name is needed');
    expect(validate('TRAINING', { ...record, courseName: 'Fire safety' })).toEqual([]);
    expect(validate('TRAINING', { ...record, courseCode: 'CPR' })).toEqual([]);
  });
});

describe('audit templates', () => {
  const question = { templateCode: 'IPC', templateName: 'IPC audit', section: 'Hands', questionText: 'Gel at entrances?', answerType: 'YES_NO' };
  it('checks questions and choices', () => {
    expect(validate('AUDIT_TEMPLATES', question)).toEqual([]);
    expect(validate('AUDIT_TEMPLATES', { ...question, answerType: 'SINGLE_CHOICE' }).join(' ')).toContain('at least two choices');
    expect(validate('AUDIT_TEMPLATES', { ...question, answerType: 'SINGLE_CHOICE', options: 'Yes:100|No:0' })).toEqual([]);
  });
  it('parses choices', () => {
    expect(parseChoiceOptions('Yes:100|Partly:50|No:0')).toEqual([{ label: 'Yes', score: 100 }, { label: 'Partly', score: 50 }, { label: 'No', score: 0 }]);
    expect(parseChoiceOptions('Only one')).toBeNull();
    expect(parseChoiceOptions('A:150|B:0')).toBeNull();
  });
  it('rejects a code that already exists and rows that disagree', () => {
    const context = lookups();
    context.existingKeys.AUDIT_TEMPLATES.add(auditTemplateKey('IPC'));
    expect(validate('AUDIT_TEMPLATES', question, context).join(' ')).toContain('already exists');
    const across = IMPORT_DEFINITIONS.AUDIT_TEMPLATES.validateAcrossRows?.([{ ...blank('AUDIT_TEMPLATES'), ...question }, { ...blank('AUDIT_TEMPLATES'), ...question, templateName: 'Other name' }]);
    expect(across?.[0]).toEqual([]);
    expect(across?.[1].join(' ')).toContain('Template name differs');
  });
});

describe('compliance', () => {
  it('lists unknown homes', () => {
    const requirement = { title: 'Fire drill', category: 'Safety', effectiveDate: '2026-01-01' };
    expect(validate('COMPLIANCE', requirement)).toEqual([]);
    expect(validate('COMPLIANCE', { ...requirement, careHomeCodes: 'OAK;NOPE' }).join(' ')).toContain('"NOPE"');
  });
});
