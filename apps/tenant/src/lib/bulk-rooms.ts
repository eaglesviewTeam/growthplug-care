import { ROOM_TYPES } from '@growthplug-care/shared-types';
import { BULK_ROOM_HEADER, BULK_ROOM_LIMIT } from '../constants/bulk-rooms';
import type { BulkRoomRow } from '../interfaces/resident.interface';

/** Splits one comma-separated line, allowing quoted values. */
function cells(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let quoted = false;
  for (const character of line) {
    if (character === '"') quoted = !quoted;
    else if (character === ',' && !quoted) { out.push(current.trim()); current = ''; } else current += character;
  }
  out.push(current.trim());
  return out;
}

/** Reads pasted or uploaded room lines and says what is wrong with each, so nothing half-valid is saved. */
export function parseBulkRooms(text: string): BulkRoomRow[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const body = lines[0]?.toLowerCase().startsWith(BULK_ROOM_HEADER.slice(0, 9).toLowerCase()) ? lines.slice(1) : lines;
  const seen = new Set<string>();
  return body.slice(0, BULK_ROOM_LIMIT).map((line, index) => {
    const [name = '', floor = '', kind = '', beds = ''] = cells(line);
    const roomType = ROOM_TYPES.find((type) => type.toLowerCase() === kind.toLowerCase()) ?? (kind ? '' : 'Single');
    const capacity = beds ? Number(beds) : 1;
    let problem = '';
    if (!name) problem = 'Give the room a name or number.';
    else if (seen.has(name.toLowerCase())) problem = 'This name appears twice in the list.';
    else if (!roomType) problem = `Kind of room must be one of: ${ROOM_TYPES.join(', ')}.`;
    else if (!Number.isInteger(capacity) || capacity < 1 || capacity > 6) problem = 'Beds must be between 1 and 6.';
    seen.add(name.toLowerCase());
    return { line: index + 1, name, floor, roomType, capacity, problem };
  });
}
