import { ENDED_ASSET_STATUSES, type AssetStatus } from '@growthplug-care/shared-types';

/** Where an asset can go next. Retired and disposed assets never come back; register a new one instead. */
export const ALLOWED_ASSET_TRANSITIONS: Record<AssetStatus, AssetStatus[]> = {
  ACTIVE: ['IN_REPAIR', 'OUT_OF_SERVICE', 'RETIRED', 'DISPOSED'],
  IN_REPAIR: ['ACTIVE', 'OUT_OF_SERVICE', 'RETIRED', 'DISPOSED'],
  OUT_OF_SERVICE: ['ACTIVE', 'IN_REPAIR', 'RETIRED', 'DISPOSED'],
  RETIRED: ['DISPOSED'],
  DISPOSED: [],
};

/** Retiring or disposing of an asset needs the archive permission. */
export const endsAssetLife = (to: AssetStatus): boolean => ENDED_ASSET_STATUSES.includes(to);

/** Why a status change is not allowed, or null when it is. */
export function assetStatusError(from: AssetStatus, to: AssetStatus, reason: string | undefined): string | null {
  if (from === to) return 'The asset already has that status.';
  if (!ALLOWED_ASSET_TRANSITIONS[from].includes(to)) {
    return from === 'DISPOSED' || from === 'RETIRED' ? 'A retired or disposed asset cannot be put back in use. Register a new asset instead.' : 'That status change is not allowed.';
  }
  if (endsAssetLife(to) && (reason?.trim().length ?? 0) < 3) return 'Give a reason for retiring or disposing of this asset.';
  return null;
}
