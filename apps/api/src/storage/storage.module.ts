import { Global, Module } from '@nestjs/common';
import { GcsStorageProvider } from './gcs-storage.provider';
import { LocalStorageProvider } from './local-storage.provider';
import { STORAGE_PROVIDER } from './interfaces/storage-provider.interface';

/** STORAGE_PROVIDER=gcs on Render and Cloud Run (neither keeps files on disk); local disk otherwise. */
@Global()
@Module({
  providers: [{ provide: STORAGE_PROVIDER, useClass: process.env['STORAGE_PROVIDER'] === 'gcs' ? GcsStorageProvider : LocalStorageProvider }],
  exports: [STORAGE_PROVIDER],
})
export class StorageModule {}
