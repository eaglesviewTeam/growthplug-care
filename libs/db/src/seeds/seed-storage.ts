import { mkdir, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';

type SeedFileSaver = (key: string, data: Buffer) => Promise<void>;

let remoteSaver: SeedFileSaver | null = null;

/**
 * Registers where demo files go instead of the local upload folder. This library cannot import the API's storage
 * classes (the API already depends on this library, which would be a circular dependency), so the seed command
 * registers them from outside, see scripts/register-seed-storage.ts.
 */
export function setSeedFileSaver(saver: SeedFileSaver | null): void {
  remoteSaver = saver;
}

/** Saves a demo file to the registered storage (Cloudinary or the bucket), otherwise to the local upload folder. */
export async function saveSeedFile(key: string, data: Buffer): Promise<void> {
  if (remoteSaver) return remoteSaver(key, data);
  const target = join(resolve(process.cwd(), process.env['UPLOAD_DIR'] ?? 'uploads'), key);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, data);
}
