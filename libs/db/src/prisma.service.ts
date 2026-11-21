import {
  INestApplication,
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { PrismaClient } from './generated-client';
import { excludeSoftDeleted, isSoftDeleteModel } from './soft-delete';

const APPEND_ONLY_MODELS = new Set([
  'AuditLog',
  'auditLog',
  'ActivityEntry',
  'activityEntry',
]);

interface ExtendedModelMethods {
  hardDeleteOne: (args: any) => Promise<any>;
  hardDeleteMany: (args: any) => Promise<any>;
  restoreOne: (args: any) => Promise<any>;
  findIncludingDeleted: (args: any) => Promise<any>;
  findManyIncludingDeleted: (args: any) => Promise<any>;
  delete: (args: { where: any; data?: { deletedBy?: any } }) => Promise<any>;
  deleteMany: (args: {
    where: any;
    data?: { deletedBy?: any };
  }) => Promise<any>;
}

type ExtendedPrismaModels = {
  [K in keyof PrismaClient]: PrismaClient[K] extends {
    findMany: (...args: any[]) => any;
  }
    ? PrismaClient[K] & ExtendedModelMethods
    : PrismaClient[K];
};

@Injectable()
class BasePrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(BasePrismaService.name);

  constructor(readonly config: { datasources: { db: { url: string } } }) {
    super({ datasources: config.datasources });
    this.extendModels();
  }

  /**
   * Models with a `deletedAt` column get soft-delete semantics: reads exclude
   * `deletedAt`, and `delete`/`deleteMany` stamp `deletedAt`/`deletedBy`
   * instead of removing rows. Real removal stays available through hardDelete*.
   */
  private extendModels() {
    const extendedClient = this.$extends({
      query: {
        $allModels: {
          async findFirst({ model, args, query }) {
            return await query(excludeSoftDeleted(model, args));
          },
          async findMany({ model, args, query }) {
            return await query(excludeSoftDeleted(model, args));
          },
          async count({ model, args, query }) {
            return await query(excludeSoftDeleted(model, args));
          },
        },
      },
    });

    (this as any)._extendedClient = extendedClient;

    const modelNames = Object.keys(this).filter(
      (key) => typeof (this as any)[key]?.findMany === 'function',
    );

    for (const modelName of modelNames) {
      const originalModel = (this as any)[modelName];
      const extendedModel = (extendedClient as any)[modelName];

      if (APPEND_ONLY_MODELS.has(modelName)) {
        Object.assign(extendedModel, {
          update: async () => {
            throw new Error(`${modelName} is append-only.`);
          },
          updateMany: async () => {
            throw new Error(`${modelName} is append-only.`);
          },
          upsert: async () => {
            throw new Error(`${modelName} is append-only.`);
          },
          delete: async () => {
            throw new Error(`${modelName} is append-only.`);
          },
          deleteMany: async () => {
            throw new Error(`${modelName} is append-only.`);
          },
        });
        continue;
      }
      if (!isSoftDeleteModel(modelName)) continue;

      const originalDelete = originalModel.delete.bind(originalModel);
      const originalDeleteMany = originalModel.deleteMany.bind(originalModel);

      Object.assign(extendedModel, {
        hardDeleteOne: async (args: any) => originalDelete(args),
        hardDeleteMany: async (args: any) => originalDeleteMany(args),
        restoreOne: async (args: any) =>
          originalModel.update({
            where: args.where,
            data: { deletedAt: null },
          }),
        findIncludingDeleted: async (args: any) =>
          originalModel.findUnique(args),
        findManyIncludingDeleted: async (args: any) =>
          originalModel.findMany(args),
        delete: async (args: { where: any; data?: { deletedBy?: any } }) => {
          const updateData: any = { deletedAt: new Date() };
          if (args.data?.deletedBy) updateData.deletedBy = args.data.deletedBy;
          return originalModel.update({ where: args.where, data: updateData });
        },
        deleteMany: async (args: {
          where: any;
          data?: { deletedBy?: any };
        }) => {
          const updateData: any = { deletedAt: new Date() };
          if (args.data?.deletedBy) updateData.deletedBy = args.data.deletedBy;
          return originalModel.updateMany({
            where: args.where,
            data: updateData,
          });
        },
      });
    }
  }

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('Connected to the database');
    } catch (error: any) {
      // Never crash here. Cloud Run kills a revision that fails to bind PORT,
      // and throwing would stop NestJS before app.listen(). The real error
      // surfaces on the first query instead.
      this.logger.error(
        `Database connection failed on init: ${error?.message ?? error}`,
      );
      this.logger.warn(
        'App started without DB connection — queries fail until DB is reachable.',
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Disconnected from the database');
  }

  async enableShutdownHooks(app: INestApplication) {
    process.on('beforeExit', async () => {
      await app.close();
    });
  }
}

// Model access is proxied so callers transparently get the extended (soft-delete)
// model rather than the raw PrismaClient one.
const ExtendedPrismaServiceProxy = new Proxy(BasePrismaService, {
  construct(target, args: [{ datasources: { db: { url: string } } }]) {
    const instance = new (target as any)(...args);

    return new Proxy(instance, {
      get(target, prop) {
        const value = target[prop];

        if (
          value &&
          typeof value === 'object' &&
          typeof value.findMany === 'function'
        ) {
          const extendedClient = (target as any)._extendedClient;
          if (extendedClient?.[prop]) return extendedClient[prop];
          return value;
        }

        return value;
      },
    });
  },
});

export const PrismaService = ExtendedPrismaServiceProxy;
export type PrismaService = BasePrismaService & ExtendedPrismaModels;
