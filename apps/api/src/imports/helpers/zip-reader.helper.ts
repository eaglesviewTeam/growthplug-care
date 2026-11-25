import { inflateRawSync } from 'zlib';
import { crc32 } from '../../reports/helpers/zip.helper';

/** One file inside a zip archive, read from the central directory without unpacking anything. */
export interface ZipEntryInfo {
  name: string;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  crc: number;
  offset: number;
  encrypted: boolean;
}

export interface ZipLimits {
  maxUnpackedBytes: number;
  maxCompressionRatio: number;
  maxEntries: number;
}

export class ZipReadError extends Error {}

const END_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const ZIP64_MARKER = 0xffffffff;

/** A name that could write outside the folder it is unpacked into, or is not a plain relative path. */
export function isUnsafeEntryName(name: string): boolean {
  if (!name || name.includes('\0') || name.includes('\\')) return true;
  if (name.startsWith('/') || /^[a-zA-Z]:/.test(name)) return true;
  return name.split('/').some((part) => part === '..');
}

/**
 * Lists the files in a zip archive and checks the whole archive against the limits before any of it is
 * unpacked. Encrypted entries, ZIP64 archives, unusual compression methods, unsafe names and archives that
 * unpack to far more than they weigh are all refused.
 */
export function listZipEntries(buffer: Buffer, limits: ZipLimits): ZipEntryInfo[] {
  const end = findEnd(buffer);
  const count = buffer.readUInt16LE(end + 10);
  const directorySize = buffer.readUInt32LE(end + 12);
  const directoryOffset = buffer.readUInt32LE(end + 16);
  if (count === 0xffff || directorySize === ZIP64_MARKER || directoryOffset === ZIP64_MARKER) throw new ZipReadError('This workbook uses a zip format that is not supported (ZIP64).');
  if (count > limits.maxEntries) throw new ZipReadError('This workbook holds too many parts to be a normal spreadsheet.');
  if (directoryOffset + directorySize > buffer.length) throw new ZipReadError('The file is damaged.');

  const entries: ZipEntryInfo[] = [];
  let cursor = directoryOffset;
  let unpacked = 0;
  for (let index = 0; index < count; index++) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== CENTRAL_SIGNATURE) throw new ZipReadError('The file is damaged.');
    const flags = buffer.readUInt16LE(cursor + 8);
    const method = buffer.readUInt16LE(cursor + 10);
    const crc = buffer.readUInt32LE(cursor + 16);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const offset = buffer.readUInt32LE(cursor + 42);
    if (cursor + 46 + nameLength > buffer.length) throw new ZipReadError('The file is damaged.');
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');
    cursor += 46 + nameLength + extraLength + commentLength;

    if (isUnsafeEntryName(name)) throw new ZipReadError('This file contains parts with unsafe names, so it was refused.');
    if (compressedSize === ZIP64_MARKER || uncompressedSize === ZIP64_MARKER || offset === ZIP64_MARKER) throw new ZipReadError('This workbook uses a zip format that is not supported (ZIP64).');
    const encrypted = (flags & 1) === 1;
    if (encrypted) throw new ZipReadError('This workbook is password protected. Remove the password and upload it again.');
    if (method !== 0 && method !== 8) throw new ZipReadError('This workbook uses a compression method that is not supported.');
    if (name.endsWith('/')) continue;
    if (compressedSize > 0 && uncompressedSize / compressedSize > limits.maxCompressionRatio) throw new ZipReadError('This file unpacks to far more than its size, so it was refused.');
    unpacked += uncompressedSize;
    if (unpacked > limits.maxUnpackedBytes) throw new ZipReadError(`This workbook is larger than ${limits.maxUnpackedBytes / 1024 / 1024} MB once unpacked, so it was refused.`);
    entries.push({ name, method, compressedSize, uncompressedSize, crc, offset, encrypted });
  }
  if (buffer.length > 0 && unpacked / buffer.length > limits.maxCompressionRatio) throw new ZipReadError('This file unpacks to far more than its size, so it was refused.');
  return entries;
}

/** Unpacks one entry. The output is capped at the size the archive declares, and the checksum must match. */
export function readZipEntry(buffer: Buffer, entry: ZipEntryInfo): Buffer {
  if (entry.offset + 30 > buffer.length || buffer.readUInt32LE(entry.offset) !== LOCAL_SIGNATURE) throw new ZipReadError('The file is damaged.');
  const nameLength = buffer.readUInt16LE(entry.offset + 26);
  const extraLength = buffer.readUInt16LE(entry.offset + 28);
  const start = entry.offset + 30 + nameLength + extraLength;
  const packed = buffer.subarray(start, start + entry.compressedSize);
  if (packed.length !== entry.compressedSize) throw new ZipReadError('The file is damaged.');
  let content: Buffer;
  try {
    // maxOutputLength stops an entry that lies about its size from filling memory.
    content = entry.method === 0 ? packed : inflateRawSync(packed, { maxOutputLength: entry.uncompressedSize + 1 });
  } catch {
    throw new ZipReadError('The file is damaged or larger than it says.');
  }
  if (content.length !== entry.uncompressedSize) throw new ZipReadError('The file is damaged.');
  if (crc32(content) !== entry.crc) throw new ZipReadError('The file is damaged (checksum mismatch).');
  return content;
}

function findEnd(buffer: Buffer): number {
  const earliest = Math.max(0, buffer.length - 22 - 0xffff);
  for (let index = buffer.length - 22; index >= earliest; index--) if (buffer.readUInt32LE(index) === END_SIGNATURE) return index;
  throw new ZipReadError('This is not a valid spreadsheet file.');
}
