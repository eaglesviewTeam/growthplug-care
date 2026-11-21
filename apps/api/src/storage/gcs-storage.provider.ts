import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Storage } from '@google-cloud/storage';
import type { Readable } from 'stream';
import type { StorageProvider } from './interfaces/storage-provider.interface';

/**
 * Files in a private Google Cloud Storage bucket. On Cloud Run the service account is picked up
 * automatically; anywhere else (Render) set GCS_CREDENTIALS_JSON to the service account key.
 * The bucket is never public: the evidence controller streams files after a permission check.
 */
@Injectable()
export class GcsStorageProvider implements StorageProvider {
  private readonly logger = new Logger(GcsStorageProvider.name);
  private readonly bucket = new Storage(this.options()).bucket(this.bucketName());

  async save(key: string, data: Buffer): Promise<void> {
    await this.bucket.file(key).save(data, { resumable: false });
  }

  async read(key: string): Promise<Readable> {
    const file = this.bucket.file(key);
    const [exists] = await file.exists();
    if (!exists) throw new NotFoundException('The file is no longer available.');
    return file.createReadStream();
  }

  async remove(key: string): Promise<void> {
    await this.bucket.file(key).delete({ ignoreNotFound: true });
  }

  private bucketName(): string {
    const name = process.env['GCS_BUCKET'];
    if (!name) throw new Error('GCS_BUCKET must be set when STORAGE_PROVIDER=gcs.');
    return name;
  }

  private options() {
    const raw = process.env['GCS_CREDENTIALS_JSON'];
    if (!raw) return {};
    try {
      const credentials = JSON.parse(Buffer.from(raw, raw.trim().startsWith('{') ? 'utf8' : 'base64').toString('utf8'));
      return { credentials, projectId: credentials.project_id };
    } catch {
      this.logger.error('GCS_CREDENTIALS_JSON is not valid JSON (or base64 of it).');
      throw new Error('GCS_CREDENTIALS_JSON is not valid.');
    }
  }
}
