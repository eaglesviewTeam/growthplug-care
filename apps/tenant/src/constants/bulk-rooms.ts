export const BULK_ROOM_HEADER = 'Room name or number,Floor,Kind of room,Beds';
export const BULK_ROOM_EXAMPLE = ['101,Ground,Single,1', '102,Ground,Single en-suite,1', '201,First,Shared,2'].join('\n');
export const BULK_ROOM_TEMPLATE = `${BULK_ROOM_HEADER}\n${BULK_ROOM_EXAMPLE}\n`;
export const BULK_ROOM_LIMIT = 200;
