/**
 * Pushes the evidence files that exist on this machine's upload folder to the storage a deployed environment uses.
 *
 * The seed writes its demo PDFs to local disk. A deployed environment (Render, Cloud Run) reads from Cloudinary or a
 * bucket instead, so seeded evidence there says "The file is no longer available". Run this once against that
 * environment's storage, with the same variables the deployed API has:
 *
 *   STORAGE_PROVIDER=cloudinary CLOUDINARY_URL=cloudinary://key:secret@cloud npm run storage:sync-files
 *   STORAGE_PROVIDER=gcs GCS_BUCKET=bucket GCS_CREDENTIALS_JSON='...' npm run storage:sync-files
 *   npm run storage:sync-files -- --dry-run     # only counts, uploads nothing
 *
 * It reads DATABASE_URL from .env, uploads each file under the key the database already holds, and skips keys with no
 * local file. Running it again is safe: an existing file is overwritten with the same content.
 */
import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { readFile } from 'fs/promises';
import { join, resolve } from 'path';
import { PrismaClient } from '../libs/db/src/generated-client';
import { CloudinaryStorageProvider } from '../apps/api/src/storage/cloudinary-storage.provider';
import { GcsStorageProvider } from '../apps/api/src/storage/gcs-storage.provider';
import type { StorageProvider } from '../apps/api/src/storage/interfaces/storage-provider.interface';

dotenv.config();

function providerFromEnvironment(): StorageProvider | null {
  switch (process.env['STORAGE_PROVIDER']) {
    case 'cloudinary': return new CloudinaryStorageProvider();
    case 'gcs': return new GcsStorageProvider();
    default: return null;
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const provider = providerFromEnvironment();
  if (!provider && !dryRun) {
    console.error('Set STORAGE_PROVIDER to cloudinary or gcs (with its credentials) to say where the files should go.');
    process.exitCode = 1;
    return;
  }
  const prisma = new PrismaClient();
  const root = resolve(process.cwd(), process.env['UPLOAD_DIR'] ?? 'uploads');
  const allRows = await prisma.evidence.findMany({ where: { deletedAt: null }, select: { storageKey: true } });
  const rows = allRows.filter((row) => row.storageKey);
  let sent = 0;
  let missing = 0;
  for (const { storageKey } of rows) {
    if (!storageKey) continue;
    let data: Buffer;
    try { data = await readFile(join(root, storageKey as string)); } catch { missing += 1; continue; }
    if (!dryRun && provider) await provider.save(storageKey as string, data);
    sent += 1;
  }
  console.log(`${dryRun ? 'Would upload' : 'Uploaded'} ${sent} of ${rows.length} evidence files. ${missing} have no local copy${missing ? ' (they need the seed run again, or the original upload)' : ''}.`);
  await prisma.$disconnect();
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
