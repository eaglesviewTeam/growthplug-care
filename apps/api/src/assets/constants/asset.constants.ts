export const ASSET_ENTITY = 'Asset';
export const ASSET_REFERENCE_PREFIX = 'AST';

/** The register is exported in one go, up to this many rows. */
export const ASSET_EXPORT_LIMIT = 10_000;

/** Asset records where the history lists stop. */
export const ASSET_HISTORY_LIMIT = 50;

/** Most levels of "contains" followed when checking for a loop; guards against bad data. */
export const MAX_ASSET_DEPTH = 50;
