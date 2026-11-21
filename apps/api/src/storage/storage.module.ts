import { Global, Module } from '@nestjs/common';
import { CloudinaryStorageProvider } from './cloudinary-storage.provider';
import { GcsStorageProvider } from './gcs-storage.provider';
import { LocalStorageProvider } from './local-storage.provider';
import { STORAGE_PROVIDER } from './interfaces/storage-provider.interface';

/** STORAGE_PROVIDER=cloudinary or gcs where there is no persistent disk (Render, Cloud Run); local disk otherwise. */
function providerClass() {
  switch (process.env['STORAGE_PROVIDER']) {
    case 'cloudinary':
      return CloudinaryStorageProvider;
    case 'gcs':
      return GcsStorageProvider;
    default:
      return LocalStorageProvider;
  }
}

@Global()
@Module({
  providers: [{ provide: STORAGE_PROVIDER, useClass: providerClass() }],
  exports: [STORAGE_PROVIDER],
})
export class StorageModule {}
