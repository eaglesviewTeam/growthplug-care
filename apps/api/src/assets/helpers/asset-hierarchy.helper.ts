import { MAX_ASSET_DEPTH } from '../constants/asset.constants';

/**
 * Would making `newParentId` the parent of `assetId` create a loop? `parentOf` maps each
 * asset to the asset that contains it (null at the top). An asset can never contain itself
 * or anything that already contains it.
 */
export function createsCycle(assetId: string, newParentId: string | null, parentOf: ReadonlyMap<string, string | null>): boolean {
  let current = newParentId;
  for (let depth = 0; current && depth < MAX_ASSET_DEPTH; depth++) {
    if (current === assetId) return true;
    current = parentOf.get(current) ?? null;
  }
  // A chain this deep is not a real building; treat it as a loop rather than follow it.
  return current !== null && current !== undefined;
}
