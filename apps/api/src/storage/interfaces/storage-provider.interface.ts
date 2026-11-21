import type { Readable } from 'stream';

/** Where uploaded files live. Local disk today; a cloud bucket can implement the same port. */
export interface StorageProvider {
  save(key: string, data: Buffer): Promise<void>;
  read(key: string): Promise<Readable>;
  remove(key: string): Promise<void>;
}

export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');
