export const MENU_ENTITY = 'Menu';
export const KITCHEN_CHECK_ENTITY = 'KitchenCheck';

export const DAY_MS = 86_400_000;

/** A published menu needs at least this many dishes before it can go live. */
export const MIN_MENU_ITEMS = 1;
export const MAX_MENU_ITEMS = 600;
export const MAX_CYCLE_WEEKS = 6;

/** Failed checks are counted over the last seven days. */
export const FAILED_CHECK_WINDOW_DAYS = 7;

/** From this hour (UTC) a missing closing check counts as missing in the dashboard figure. */
export const CLOSING_DUE_HOUR_UTC = 17;

/** Days shown on the meal schedule. */
export const SCHEDULE_DAYS = 7;

/**
 * Words in a dish name or description that make it unsafe for someone on a modified texture,
 * unless the dish is tagged as having a texture-modified version.
 */
export const TEXTURE_RISK_KEYWORDS = [
  'crusty', 'crunchy', 'crispy', 'crisps', 'toast', 'nuts', 'seeds', 'steak', 'chop', 'chops', 'bacon', 'raw',
  'biscuit', 'biscuits', 'crackers', 'popcorn', 'sticky', 'chewy', 'tough', 'hard',
] as const;

export const MISSING_CHECKS_MARKER = 'Missing kitchen checks reminder';
