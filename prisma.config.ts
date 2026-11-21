import { defineConfig, env } from '@prisma/config';
import * as dotenv from 'dotenv';
dotenv.config();

export default defineConfig({
  schema: 'libs/db/src/prisma/schema.prisma',
  migrations: {
    // Prisma's automatic seed hook must stay safe for any environment — dummy
    // data is opt-in via `npm run db:seed`.
    seed: 'ts-node libs/db/src/production-seed.ts',
  },
  engine: 'classic',
  datasource: {
    url: env('DATABASE_URL'),
    directUrl: env('DIRECT_URL'),
  },
});
