import type { ImportEntity } from '@growthplug-care/shared-types';
import type { RollbackAssessment, RollbackContext, RollbackPlan } from '../interfaces/import-rollback.interface';
import { addReason, editedSince, pluralise, retiredEmail, retiredValue } from '../helpers/import-rollback.helper';
import { actionsRaisedFrom, activityAfterImport, countReferences, evidenceLinkedTo, model, softDelete, tasksFor } from './rollback-queries';

type Row = Record<string, unknown> & { id: string; updatedAt: Date };

const EMPTY: RollbackAssessment = { labels: new Map(), blockers: new Map(), notes: [] };

async function load(context: RollbackContext, modelName: string, ids: string[], select: object): Promise<Row[]> {
  return (await model(context.prisma, modelName).findMany({ where: { id: { in: ids }, organisationId: context.organisationId }, select: { id: true, updatedAt: true, ...select } })) as Row[];
}

function start(rows: Row[], label: (row: Row) => string): RollbackAssessment {
  return { ...EMPTY, labels: new Map(rows.map((row) => [row.id, label(row)])), blockers: new Map(), notes: [] };
}

/** Adds "N things refer to this" reasons for each id. */
function addCounts(assessment: RollbackAssessment, counts: Map<string, number>, noun: [string, string], advice: string): void {
  for (const [id, count] of counts) addReason(assessment.blockers, id, `${pluralise(count, noun[0], noun[1])} ${count === 1 ? 'is' : 'are'} now ${advice}`);
}

function markEdited(assessment: RollbackAssessment, rows: Row[], importedAt: Date): void {
  for (const row of rows) if (editedSince(row, importedAt)) addReason(assessment.blockers, row.id, 'It has been edited since it was imported.');
}

/** Records the import created that other records can hang notes, files, tasks and actions off. */
async function addCommonDependants(assessment: RollbackAssessment, context: RollbackContext, entityType: string, ids: string[], options: { actionSource?: string } = {}): Promise<void> {
  addCounts(assessment, await evidenceLinkedTo(context, entityType, ids), ['file', 'files'], 'attached to it. Remove the files first.');
  addCounts(assessment, await tasksFor(context, entityType, ids), ['task', 'tasks'], 'linked to it. Complete or remove them first.');
  addCounts(assessment, await activityAfterImport(context, entityType, ids), ['note or status change', 'notes and status changes'], 'recorded on it since the import.');
  if (options.actionSource) addCounts(assessment, await actionsRaisedFrom(context, options.actionSource, ids), ['corrective action', 'corrective actions'], 'raised from it.');
}

/** Region, home, requirement, template, action, risk, incident, complaint, document: anything with a plain soft delete. */
function simplePlan(config: { model: string; select: object; label: (row: Row) => string; entityType?: string; actionSource?: string; extra?: (assessment: RollbackAssessment, context: RollbackContext, ids: string[], rows: Row[]) => Promise<void> }): RollbackPlan {
  return {
    async assess(context, ids) {
      const rows = await load(context, config.model, ids, config.select);
      const assessment = start(rows, config.label);
      markEdited(assessment, rows, context.importedAt);
      if (config.entityType) await addCommonDependants(assessment, context, config.entityType, ids, { actionSource: config.actionSource });
      await config.extra?.(assessment, context, ids, rows);
      return assessment;
    },
    async remove(tx, _context, ids, actor) {
      await softDelete(tx, config.model, { id: { in: ids } }, actor);
    },
  };
}

const HOME_DEPENDANTS: Array<[string, string, string]> = [
  ['resident', 'resident', 'residents'],
  ['room', 'room', 'rooms'],
  ['userRoleAssignment', 'person with access', 'people with access'],
  ['complianceAssignment', 'compliance requirement', 'compliance requirements (roll back the compliance import first)'],
  ['audit', 'audit', 'audits'],
  ['correctiveAction', 'corrective action', 'corrective actions'],
  ['incident', 'incident', 'incidents'],
  ['risk', 'risk', 'risks'],
  ['complaint', 'complaint', 'complaints'],
  ['safeguardingCase', 'safeguarding case', 'safeguarding cases'],
  ['document', 'document', 'documents'],
  ['asset', 'asset', 'assets'],
  ['workOrder', 'work order', 'work orders'],
  ['maintenanceSchedule', 'maintenance schedule', 'maintenance schedules'],
  ['cleaningSchedule', 'cleaning schedule', 'cleaning schedules'],
  ['ipcOutbreak', 'infection outbreak', 'infection outbreaks'],
  ['kitchenCheck', 'kitchen check', 'kitchen checks'],
  ['carePlan', 'care plan', 'care plans'],
  ['purchaseRequest', 'purchase request', 'purchase requests'],
  ['purchaseOrder', 'purchase order', 'purchase orders'],
  ['vehicle', 'vehicle', 'vehicles'],
  ['transportBooking', 'transport booking', 'transport bookings'],
  ['preparednessCheck', 'preparedness check', 'preparedness checks'],
];

const USER_DEPENDANTS: Array<[string, string, string, string]> = [
  ['careHome', 'homeManagerId', 'care home', 'care homes (manager)'],
  ['careHome', 'deputyManagerId', 'care home', 'care homes (deputy manager)'],
  ['region', 'managerId', 'region', 'regions'],
  ['department', 'managerId', 'department', 'departments'],
  ['user', 'reportingManagerId', 'person who reports', 'people who report'],
  ['complianceAssignment', 'ownerId', 'compliance requirement', 'compliance requirements'],
  ['correctiveAction', 'ownerId', 'corrective action', 'corrective actions'],
  ['risk', 'ownerId', 'risk', 'risks'],
  ['incident', 'reporterId', 'incident they reported', 'incidents they reported'],
  ['complaint', 'handlerId', 'complaint', 'complaints'],
  ['document', 'ownerId', 'document', 'documents'],
  ['audit', 'auditorId', 'audit', 'audits'],
  ['trainingRecord', 'userId', 'training record', 'training records'],
  ['task', 'assigneeId', 'task', 'tasks'],
];

const regions = simplePlan({
  model: 'region',
  select: { name: true, code: true },
  label: (row) => `${row['name']} (${row['code']})`,
  async extra(assessment, context, ids) {
    addCounts(assessment, await countReferences(context, 'careHome', 'regionId', ids), ['care home', 'care homes'], 'in this region. Roll back the care homes import first.');
    addCounts(assessment, await countReferences(context, 'userRoleAssignment', 'regionId', ids), ['person', 'people'], 'given access to this region.');
  },
});
const regionRemove = regions.remove;
regions.remove = async (tx, context, ids, actor) => {
  const rows = (await model(tx, 'region').findMany({ where: { id: { in: ids } }, select: { id: true, code: true } })) as Array<{ id: string; code: string }>;
  await regionRemove(tx, context, ids, actor);
  // The code is freed so the same file can be imported again.
  for (const row of rows) await model(tx, 'region').update({ where: { id: row.id }, data: { code: retiredValue(row.code, row.id) } });
};

const careHomes: RollbackPlan = {
  async assess(context, ids) {
    const rows = await load(context, 'careHome', ids, { name: true, code: true });
    const assessment = start(rows, (row) => `${row['name']} (${row['code']})`);
    markEdited(assessment, rows, context.importedAt);
    for (const [modelName, singular, plural] of HOME_DEPENDANTS) addCounts(assessment, await countReferences(context, modelName, 'careHomeId', ids), [singular, plural], 'attached to this home.');
    return assessment;
  },
  async remove(tx, _context, ids, actor) {
    const rows = (await model(tx, 'careHome').findMany({ where: { id: { in: ids } }, select: { id: true, code: true } })) as Array<{ id: string; code: string }>;
    await softDelete(tx, 'careHome', { id: { in: ids } }, actor);
    for (const row of rows) await model(tx, 'careHome').update({ where: { id: row.id }, data: { code: retiredValue(row.code, row.id) } });
  },
};

const users: RollbackPlan = {
  async assess(context, ids) {
    const rows = await load(context, 'user', ids, { email: true, accountStatus: true, lastLoginAt: true });
    const assessment = start(rows, (row) => String(row['email']));
    for (const row of rows) {
      if (row['accountStatus'] !== 'INVITED' || row['lastLoginAt']) addReason(assessment.blockers, row.id, 'This person has been invited or has signed in, so their account is in use.');
    }
    markEdited(assessment, rows, context.importedAt);
    for (const [modelName, field, singular, plural] of USER_DEPENDANTS) {
      if (modelName === 'user') addCounts(assessment, await countReferences(context, modelName, field, ids), [singular, plural], 'listed under this person as their manager.');
      else addCounts(assessment, await countReferences(context, modelName, field, ids), [singular, plural], 'linked to this person.');
    }
    const assignments = await model(context.prisma, 'userRoleAssignment').findMany({ where: { userId: { in: ids } }, select: { userId: true, createdAt: true, updatedAt: true } });
    for (const assignment of assignments) {
      const changed = (assignment['updatedAt'] as Date).getTime() > context.importedAt.getTime() || (assignment['createdAt'] as Date).getTime() > context.importedAt.getTime();
      if (changed) addReason(assessment.blockers, assignment['userId'] as string, 'Their access was changed after the import.');
    }
    return assessment;
  },
  async remove(tx, _context, ids, actor) {
    await softDelete(tx, 'userRoleAssignment', { userId: { in: ids } }, actor);
    await softDelete(tx, 'user', { id: { in: ids } }, actor);
    // The email is freed so the same file can be imported again.
    for (const id of ids) await model(tx, 'user').update({ where: { id }, data: { email: retiredEmail(id) } });
  },
};

const compliance: RollbackPlan = {
  async assess(context, ids) {
    const rows = await load(context, 'complianceRequirement', ids, { reference: true, title: true });
    const assessment = start(rows, (row) => `${row['reference']} ${row['title']}`);
    markEdited(assessment, rows, context.importedAt);
    const assignments = (await model(context.prisma, 'complianceAssignment').findMany({ where: { requirementId: { in: ids } }, select: { id: true, requirementId: true, createdAt: true, updatedAt: true } })) as Array<{ id: string; requirementId: string; createdAt: Date; updatedAt: Date }>;
    const requirementOf = new Map(assignments.map((assignment) => [assignment.id, assignment.requirementId]));
    for (const assignment of assignments) {
      if (assignment.updatedAt.getTime() > context.importedAt.getTime() || assignment.createdAt.getTime() > context.importedAt.getTime()) addReason(assessment.blockers, assignment.requirementId, 'A home\'s review of it has changed since the import.');
    }
    const assignmentIds = assignments.map((assignment) => assignment.id);
    if (assignmentIds.length) {
      for (const [assignmentId, count] of await countReferences(context, 'complianceReview', 'assignmentId', assignmentIds)) addReason(assessment.blockers, requirementOf.get(assignmentId) as string, `${pluralise(count, 'review')} recorded.`);
      for (const [assignmentId, count] of await evidenceLinkedTo(context, 'ComplianceAssignment', assignmentIds)) addReason(assessment.blockers, requirementOf.get(assignmentId) as string, `${pluralise(count, 'file')} attached.`);
      for (const [assignmentId, count] of await tasksFor(context, 'ComplianceAssignment', assignmentIds)) addReason(assessment.blockers, requirementOf.get(assignmentId) as string, `${pluralise(count, 'task')} linked.`);
    }
    assessment.notes.push('Compliance categories created by the import stay; delete them from Settings if unwanted.');
    return assessment;
  },
  async remove(tx, _context, ids, actor) {
    await softDelete(tx, 'complianceAssignment', { requirementId: { in: ids } }, actor);
    await softDelete(tx, 'complianceRequirement', { id: { in: ids } }, actor);
  },
};

const auditTemplates: RollbackPlan = {
  async assess(context, ids) {
    const rows = await load(context, 'auditTemplate', ids, { code: true, name: true });
    const assessment = start(rows, (row) => `${row['code']} ${row['name']}`);
    markEdited(assessment, rows, context.importedAt);
    addCounts(assessment, await countReferences(context, 'audit', 'templateId', ids), ['audit', 'audits'], 'based on this template.');
    return assessment;
  },
  async remove(tx, _context, ids, actor) {
    const rows = (await model(tx, 'auditTemplate').findMany({ where: { id: { in: ids } }, select: { id: true, code: true } })) as Array<{ id: string; code: string }>;
    await softDelete(tx, 'auditTemplate', { id: { in: ids } }, actor);
    for (const row of rows) await model(tx, 'auditTemplate').update({ where: { id: row.id }, data: { code: retiredValue(row.code, row.id) } });
  },
};

const actions = simplePlan({ model: 'correctiveAction', select: { reference: true, title: true }, label: (row) => `${row['reference']} ${row['title']}`, entityType: 'CorrectiveAction' });
const risks = simplePlan({ model: 'risk', select: { reference: true, title: true }, label: (row) => `${row['reference']} ${row['title']}`, entityType: 'Risk', actionSource: 'RISK' });
const incidents = simplePlan({ model: 'incident', select: { reference: true, title: true }, label: (row) => `${row['reference']} ${row['title']}`, entityType: 'Incident', actionSource: 'INCIDENT' });
const complaints = simplePlan({
  model: 'complaint',
  select: { reference: true, category: true },
  label: (row) => `${row['reference']} (${row['category']})`,
  entityType: 'Complaint',
  actionSource: 'COMPLAINT',
  async extra(assessment, context, ids) {
    addCounts(assessment, await countReferences(context, 'complaintCommunication', 'complaintId', ids, { createdAt: { gt: context.importedAt } }), ['message', 'messages'], 'logged since the import.');
  },
});

const documents: RollbackPlan = {
  async assess(context, ids) {
    const rows = await load(context, 'document', ids, { reference: true, title: true });
    const assessment = start(rows, (row) => `${row['reference']} ${row['title']}`);
    markEdited(assessment, rows, context.importedAt);
    const versions = (await model(context.prisma, 'documentVersion').findMany({ where: { documentId: { in: ids } }, select: { id: true, documentId: true, versionNumber: true } })) as Array<{ id: string; documentId: string; versionNumber: number }>;
    const documentOf = new Map(versions.map((version) => [version.id, version.documentId]));
    for (const version of versions) if (version.versionNumber > 1) addReason(assessment.blockers, version.documentId, 'A newer version has been added since the import.');
    const versionIds = versions.map((version) => version.id);
    if (versionIds.length) {
      for (const [versionId, count] of await countReferences(context, 'documentAcknowledgement', 'versionId', versionIds)) addReason(assessment.blockers, documentOf.get(versionId) as string, `${pluralise(count, 'staff acknowledgement')} recorded.`);
      for (const [versionId, count] of await countReferences(context, 'documentDownload', 'versionId', versionIds)) addReason(assessment.blockers, documentOf.get(versionId) as string, `It has been downloaded ${count === 1 ? 'once' : `${count} times`}.`);
    }
    assessment.notes.push('Files attached from the Attach files step are removed with their documents. Document categories created by the import stay.');
    return assessment;
  },
  async remove(tx, _context, ids, actor) {
    const versions = (await model(tx, 'documentVersion').findMany({ where: { documentId: { in: ids } }, select: { id: true } })) as Array<{ id: string }>;
    if (versions.length) await softDelete(tx, 'evidence', { linkedEntityType: 'DocumentVersion', linkedEntityId: { in: versions.map((version) => version.id) } }, actor);
    await softDelete(tx, 'document', { id: { in: ids } }, actor);
  },
};

const training: RollbackPlan = {
  async assess(context, ids) {
    const rows = (await model(context.prisma, 'trainingRecord').findMany({ where: { id: { in: ids }, organisationId: context.organisationId }, select: { id: true, updatedAt: true, completedAt: true, user: { select: { email: true } }, course: { select: { code: true } } } })) as unknown as Array<{ id: string; updatedAt: Date; completedAt: Date; user: { email: string }; course: { code: string } }>;
    const assessment: RollbackAssessment = { labels: new Map(rows.map((row) => [row.id, `${row.course.code} for ${row.user.email} (${row.completedAt.toISOString().slice(0, 10)})`])), blockers: new Map(), notes: [] };
    markEdited(assessment, rows as unknown as Row[], context.importedAt);
    addCounts(assessment, await evidenceLinkedTo(context, 'TrainingRecord', ids), ['certificate', 'certificates'], 'attached. Remove them first.');
    assessment.notes.push('Courses created by the import stay; retire them in Workforce settings if unwanted. Training records have no recycle bin, so they are removed for good.');
    return assessment;
  },
  async remove(tx, _context, ids) {
    await model(tx, 'trainingRecord').deleteMany({ where: { id: { in: ids } } });
  },
};

export const ROLLBACK_PLANS: Record<ImportEntity, RollbackPlan> = {
  REGIONS: regions,
  CARE_HOMES: careHomes,
  USERS: users,
  COMPLIANCE: compliance,
  AUDIT_TEMPLATES: auditTemplates,
  ACTIONS: actions,
  RISKS: risks,
  INCIDENTS: incidents,
  COMPLAINTS: complaints,
  DOCUMENTS: documents,
  TRAINING: training,
};
