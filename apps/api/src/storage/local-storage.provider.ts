import { Injectable, NotFoundException } from '@nestjs/common';
import { createReadStream } from 'fs';
import { mkdir, rm, stat, writeFile } from 'fs/promises';
import { dirname, join, resolve, sep } from 'path';
import type { Readable } from 'stream';
import type { StorageProvider } from './interfaces/storage-provider.interface';

/** Files are never served from a public path; the evidence controller streams them after a permission check. */
@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private readonly root = resolve(process.cwd(), process.env['UPLOAD_DIR'] ?? 'uploads');

  async save(key: string, data: Buffer): Promise<void> {
    const target = this.pathFor(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
  }

  async read(key: string): Promise<Readable> {
    const target = this.pathFor(key);
    try {
      await stat(target);
    } catch {
      throw new NotFoundException('The file is no longer available.');
    }
    return createReadStream(target);
  }

  async remove(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true });
  }

  /** Rejects any key that would resolve outside the upload folder. */
  private pathFor(key: string): string {
    const target = resolve(join(this.root, key));
    if (!target.startsWith(this.root + sep)) throw new NotFoundException('The file is no longer available.');
    return target;
  }
}
