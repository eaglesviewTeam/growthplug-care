import 'reflect-metadata';
import * as dotenv from 'dotenv';
import * as bcrypt from 'bcrypt';
import { PrismaClient } from './generated-client';

dotenv.config();

/**
 * What the app needs to start: one platform administrator. Safe for any environment.
 * Organisations, their roles and categories are created from the admin console.
 */
export async function seedProduction(prisma: PrismaClient): Promise<void> {
  const email = process.env['SEED_ADMIN_EMAIL']?.trim().toLowerCase();
  const password = process.env['SEED_ADMIN_PASSWORD'];
  if (!email || !password) {
    console.log('SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set — skipping platform administrator.');
    return;
  }
  const existing = await prisma.platformAdmin.findUnique({ where: { email } });
  if (existing) {
    console.log(`Platform administrator ${email} already exists.`);
    return;
  }
  await prisma.platformAdmin.create({
    data: { email, name: process.env['SEED_ADMIN_NAME'] ?? 'Platform Admin', passwordHash: await bcrypt.hash(password, 12) },
  });
  console.log(`Created platform administrator ${email}.`);
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seedProduction(prisma)
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
