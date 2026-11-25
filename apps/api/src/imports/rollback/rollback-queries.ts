import { Prisma } from '@growthplug-care/db';
import type { RollbackContext } from '../interfaces/import-rollback.interface';

/** The slice of a Prisma model delegate the rollback checks use. Model names are chosen at run time. */
interface ModelDelegate {
  findMany(args: object): Promise<Array<Record<string, unknown>>>;
  updateMany(args: object): Promise<{ count: number }>;
  update(args: object): Promise<unknown>;
  deleteMany(args: object): Promise<{ count: number }>;
}

export const model = (client: unknown, name: string): ModelDelegate => (client as Record<string, ModelDelegate>)[name];

const MAX_ROWS = 50_000;

/** For each id, how many live rows of `modelName` point at it through `field`. Rows deleted earlier are ignored. */
export async function countReferences(context: RollbackContext, modelName: string, field: string, ids: string[], where: object = {}): Promise<Map<string, number>> {
  const rows = await model(context.prisma, modelName).findMany({ where: { [field]: { in: ids }, ...where }, select: { [field]: true }, take: MAX_ROWS });
  const counts = new Map<string, number>();
  for (const row of rows) {
    const id = row[field] as string | null;
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** Files attached to the records, through the evidence store. */
export const evidenceLinkedTo = (context: RollbackContext, linkedEntityType: string, ids: string[]) =>
  countReferences(context, 'evidence', 'linkedEntityId', ids, { organisationId: context.organisationId, linkedEntityType });

/** Tasks raised for the records. */
export const tasksFor = (context: RollbackContext, sourceType: string, ids: string[]) =>
  countReferences(context, 'task', 'sourceId', ids, { organisationId: context.organisationId, sourceType });

/** Corrective actions raised from the records. */
export const actionsRaisedFrom = (context: RollbackContext, sourceType: string, ids: string[]) =>
  countReferences(context, 'correctiveAction', 'sourceId', ids, { organisationId: context.organisationId, sourceType });

/** Notes and status changes written on the records after the import. */
export const activityAfterImport = (context: RollbackContext, entityType: string, ids: string[]) =>
  countReferences(context, 'activityEntry', 'entityId', ids, { organisationId: context.organisationId, entityType, createdAt: { gt: context.importedAt } });

/** Models that record who deleted a row, read from the generated schema because not every soft-deletable model has the column. */
const MODELS_WITH_DELETED_BY: ReadonlySet<string> = new Set(Prisma.dmmf.datamodel.models.filter((entry) => entry.fields.some((field) => field.name === 'deletedBy')).map((entry) => entry.name));

/** What to write on a row being removed: when, and by whom where the table keeps that. */
export function deletionStamp(modelName: string, actor: { id: string; name: string }): { deletedAt: Date; deletedBy?: { id: string; name: string } } {
  const hasWho = MODELS_WITH_DELETED_BY.has(modelName.charAt(0).toUpperCase() + modelName.slice(1));
  return hasWho ? { deletedAt: new Date(), deletedBy: actor } : { deletedAt: new Date() };
}

/** Marks rows as deleted the same way the rest of the system does. */
export async function softDelete(tx: Prisma.TransactionClient, modelName: string, where: object, actor: { id: string; name: string }): Promise<void> {
  await model(tx, modelName).updateMany({ where, data: deletionStamp(modelName, actor) });
}
