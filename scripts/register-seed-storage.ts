/**
 * Preloaded by `npm run db:seed` (ts-node -r). When STORAGE_PROVIDER is cloudinary or gcs it makes the seed save its
 * demo files there, using the same storage classes the API reads with; otherwise the seed writes to the local folder.
 * It lives outside libs/db so the library does not depend on the API.
 */
import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { setSeedFileSaver } from '../libs/db/src/seeds/seed-storage';
import { CloudinaryStorageProvider } from '../apps/api/src/storage/cloudinary-storage.provider';
import { GcsStorageProvider } from '../apps/api/src/storage/gcs-storage.provider';

dotenv.config();

const provider = process.env['STORAGE_PROVIDER'];
if (provider === 'cloudinary') {
  const storage = new CloudinaryStorageProvider();
  setSeedFileSaver((key, data) => storage.save(key, data));
} else if (provider === 'gcs') {
  const storage = new GcsStorageProvider();
  setSeedFileSaver((key, data) => storage.save(key, data));
}
