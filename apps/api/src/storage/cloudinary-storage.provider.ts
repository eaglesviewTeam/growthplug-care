import { Injectable, NotFoundException } from '@nestjs/common';
import { Readable } from 'stream';
import { v2 as cloudinary } from 'cloudinary';
import type { StorageProvider } from './interfaces/storage-provider.interface';
import { CLOUDINARY_DEFAULT_ROOT_FOLDER, CLOUDINARY_DELIVERY_TYPE, CLOUDINARY_LINK_LIFETIME_SECONDS, CLOUDINARY_RESOURCE_TYPE } from './constants/cloudinary.constants';

/**
 * Files in Cloudinary. Set CLOUDINARY_URL (cloudinary://key:secret@cloud-name) or the three
 * CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET variables.
 * Assets are "authenticated", so they are never public: the evidence controller checks the
 * permission and streams the file from a short-lived signed link.
 */
@Injectable()
export class CloudinaryStorageProvider implements StorageProvider {
  constructor() {
    this.configure();
  }

  async save(key: string, data: Buffer): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { public_id: this.publicId(key), asset_folder: this.folderOf(key), resource_type: CLOUDINARY_RESOURCE_TYPE, type: CLOUDINARY_DELIVERY_TYPE, overwrite: true, use_filename: false },
        (error) => (error ? reject(new Error(`Cloudinary upload failed: ${error.message}`)) : resolve()),
      );
      stream.end(data);
    });
  }

  async read(key: string): Promise<Readable> {
    const url = cloudinary.url(this.publicId(key), {
      resource_type: CLOUDINARY_RESOURCE_TYPE,
      type: CLOUDINARY_DELIVERY_TYPE,
      sign_url: true,
      secure: true,
      expires_at: Math.floor(Date.now() / 1000) + CLOUDINARY_LINK_LIFETIME_SECONDS,
    });
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new NotFoundException('The file is no longer available.');
    return Readable.fromWeb(response.body as never);
  }

  async remove(key: string): Promise<void> {
    await cloudinary.uploader.destroy(this.publicId(key), { resource_type: CLOUDINARY_RESOURCE_TYPE, type: CLOUDINARY_DELIVERY_TYPE, invalidate: true });
  }

  /** growthplug-care/<organisationId>/<year>/<id>, so the media library shows real folders. */
  private publicId(key: string): string {
    const root = process.env['CLOUDINARY_FOLDER'] || CLOUDINARY_DEFAULT_ROOT_FOLDER;
    return `${root}/${key}`;
  }

  private folderOf(key: string): string {
    return this.publicId(key).split('/').slice(0, -1).join('/');
  }

  private configure(): void {
    const { CLOUDINARY_URL, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
    if (CLOUDINARY_URL) return; // the SDK reads it itself
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      throw new Error('Set CLOUDINARY_URL (or CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET) when STORAGE_PROVIDER=cloudinary.');
    }
    cloudinary.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET, secure: true });
  }
}
