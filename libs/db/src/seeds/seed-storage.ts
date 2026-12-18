import 'reflect-metadata';
import { mkdir, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';
// eslint-disable-next-line @nx/enforce-module-boundaries -- seeding reuses the API's own storage classes so files land exactly where the API reads them
import { CloudinaryStorageProvider } from '../../../../apps/api/src/storage/cloudinary-storage.provider';
// eslint-disable-next-line @nx/enforce-module-boundaries -- seeding reuses the API's own storage classes so files land exactly where the API reads them
import { GcsStorageProvider } from '../../../../apps/api/src/storage/gcs-storage.provider';

/**
 * Saves a demo file where the API will read it: Cloudinary or the bucket when STORAGE_PROVIDER says so, otherwise the
 * local upload folder. Seeding a deployed environment with its storage variables set therefore leaves nothing on this
 * machine, and the evidence opens there.
 */
export async function saveSeedFile(key: string, data: Buffer): Promise<void> {
  const provider = process.env['STORAGE_PROVIDER'];
  if (provider === 'cloudinary') return new CloudinaryStorageProvider().save(key, data);
  if (provider === 'gcs') return new GcsStorageProvider().save(key, data);
  const target = join(resolve(process.cwd(), process.env['UPLOAD_DIR'] ?? 'uploads'), key);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, data);
}
