import { Global, Module } from '@nestjs/common';
import { CloudinaryStorageProvider } from './cloudinary-storage.provider';
import { GcsStorageProvider } from './gcs-storage.provider';
import { LocalStorageProvider } from './local-storage.provider';
import { STORAGE_PROVIDER } from './interfaces/storage-provider.interface';

/**
 * STORAGE_PROVIDER=cloudinary or gcs wherever there is no persistent disk (Render, Cloud Run). Local disk is for development
 * only: in production the API refuses to start on it, so a missing or misspelt setting cannot quietly keep uploads on the
 * server, where they would be lost at the next restart. ALLOW_LOCAL_STORAGE=true is the explicit opt-out for a host that
 * really has a persistent disk.
 */
function providerClass() {
  switch (process.env['STORAGE_PROVIDER']) {
    case 'cloudinary':
      return CloudinaryStorageProvider;
    case 'gcs':
      return GcsStorageProvider;
    default:
      if (process.env['NODE_ENV'] === 'production' && process.env['ALLOW_LOCAL_STORAGE'] !== 'true') {
        throw new Error('STORAGE_PROVIDER must be cloudinary or gcs in production, so files are never kept on the server. Set it, or set ALLOW_LOCAL_STORAGE=true only if this host has a persistent disk.');
      }
      return LocalStorageProvider;
  }
}

@Global()
@Module({
  providers: [{ provide: STORAGE_PROVIDER, useClass: providerClass() }],
  exports: [STORAGE_PROVIDER],
})
export class StorageModule {}
