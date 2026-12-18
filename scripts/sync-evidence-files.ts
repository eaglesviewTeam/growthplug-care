/**
 * Makes sure every demo evidence file exists in the storage a deployed environment reads from (Cloudinary or a bucket).
 *
 * The seed used to write its demo PDFs to local disk, so seeded evidence in a deployed environment said "The file is no
 * longer available". This runs on every deploy and fixes that without any local files:
 *
 *  - It only looks at evidence of the demo organisation (CarePlus Paradise), so real customers' files are never touched.
 *  - A file that already exists in storage is left alone, so running it again changes nothing.
 *  - A missing file is uploaded from the local upload folder when there is one, otherwise a demo PDF is generated for it.
 *  - With STORAGE_PROVIDER unset (local development) it does nothing and exits cleanly, so it is safe in any pipeline.
 *
 *   STORAGE_PROVIDER=cloudinary CLOUDINARY_URL=cloudinary://key:secret@cloud npm run storage:sync-files
 *   STORAGE_PROVIDER=gcs GCS_BUCKET=bucket GCS_CREDENTIALS_JSON='...' npm run storage:sync-files
 *   npm run storage:sync-files -- --dry-run     # only counts, uploads nothing
 */
import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { readFile } from 'fs/promises';
import { join, resolve } from 'path';
import { PrismaClient } from '../libs/db/src/generated-client';
import { buildPdf } from '../libs/db/src/seeds/evidence.seed';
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

const DEMO_ORGANISATION = 'CarePlus Paradise';

async function existsInStorage(provider: StorageProvider, key: string): Promise<boolean> {
  try {
    const stream = await provider.read(key);
    stream.destroy();
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const provider = providerFromEnvironment();
  if (!provider) {
    console.log('STORAGE_PROVIDER is not cloudinary or gcs, so there is no remote storage to fill. Nothing to do.');
    return;
  }
  const prisma = new PrismaClient();
  try {
    const organisation = await prisma.organisation.findFirst({ where: { legalName: DEMO_ORGANISATION }, select: { id: true } });
    if (!organisation) return console.log('No demo organisation in this database. Nothing to do.');
    const root = resolve(process.cwd(), process.env['UPLOAD_DIR'] ?? 'uploads');
    const rows = await prisma.evidence.findMany({
      where: { organisationId: organisation.id, deletedAt: null, recordType: null },
      select: { storageKey: true, title: true, description: true, fileName: true, mimeType: true },
    });
    let present = 0;
    let uploaded = 0;
    let generated = 0;
    for (const row of rows) {
      if (!row.storageKey) continue;
      if (await existsInStorage(provider, row.storageKey)) { present += 1; continue; }
      let data: Buffer;
      try {
        data = await readFile(join(root, row.storageKey));
        uploaded += 1;
      } catch {
        data = await buildPdf(row.title, [row.description ?? 'Demo evidence.', `File: ${row.fileName}`]);
        generated += 1;
      }
      if (!dryRun) await provider.save(row.storageKey, data);
    }
    console.log(`${dryRun ? 'Would fill' : 'Filled'} ${uploaded + generated} missing demo files (${uploaded} from the local folder, ${generated} generated). ${present} were already in storage.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
