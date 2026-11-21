import { Prisma } from './generated-client';

/**
 * Models that have a `deletedAt` column, read from the generated schema so a
 * new model is covered without editing this list. Filtering a model without
 * the column makes Prisma reject the whole query.
 */
export const SOFT_DELETE_MODELS: ReadonlySet<string> = new Set(
  Prisma.dmmf.datamodel.models
    .filter((model) => model.fields.some((field) => field.name === 'deletedAt'))
    .map((model) => model.name),
);

/** Accepts the model name (`PaymentTransaction`) or client key (`paymentTransaction`). */
export function isSoftDeleteModel(model: string | undefined): boolean {
  if (!model) return false;
  return SOFT_DELETE_MODELS.has(model.charAt(0).toUpperCase() + model.slice(1));
}

/** Adds `deletedAt: null` to a read's where clause, only for soft-delete models. */
export function excludeSoftDeleted<A extends { where?: object }>(model: string | undefined, args: A): A {
  if (!isSoftDeleteModel(model)) return args;
  return { ...args, where: { ...(args.where ?? {}), deletedAt: null } };
}
