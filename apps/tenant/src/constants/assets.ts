import { ASSET_CATEGORIES, ASSET_CATEGORY_LABELS, ASSET_CONDITIONS, ASSET_STATUSES, ASSET_STATUS_LABELS } from '@growthplug-care/shared-types';
import type { AssetFormValues, AssetStatusMode } from '../interfaces/asset.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

/** Words as well as colour, so the state is clear without seeing the colour. */
export const ASSET_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  ACTIVE: { tone: 'g', label: ASSET_STATUS_LABELS.ACTIVE },
  IN_REPAIR: { tone: 'a', label: ASSET_STATUS_LABELS.IN_REPAIR },
  OUT_OF_SERVICE: { tone: 'r', label: ASSET_STATUS_LABELS.OUT_OF_SERVICE },
  RETIRED: { tone: 'n', label: ASSET_STATUS_LABELS.RETIRED },
  DISPOSED: { tone: 'n', label: ASSET_STATUS_LABELS.DISPOSED },
};

export const ASSET_CATEGORY_OPTIONS = ASSET_CATEGORIES.map((value) => ({ value, label: ASSET_CATEGORY_LABELS[value] }));
export const ASSET_STATUS_OPTIONS = ASSET_STATUSES.map((value) => ({ value, label: ASSET_STATUS_LABELS[value] }));
export const ASSET_CONDITION_OPTIONS = ASSET_CONDITIONS.map((value) => ({ value, label: value }));

export const EMPTY_ASSET_FORM: AssetFormValues = {
  careHomeId: '',
  category: '',
  name: '',
  location: '',
  parentAssetId: '',
  manufacturer: '',
  modelName: '',
  serialNumber: '',
  purchaseDate: '',
  purchaseCost: '',
  supplierId: '',
  warrantyExpiry: '',
  condition: '',
  nextServiceDue: '',
  ownerId: '',
  notes: '',
};

/** The register's quick views, each a query on the list. */
export const ASSET_VIEW_OPTIONS = [
  { value: '', label: 'All assets in use' },
  { value: 'serviceDue', label: 'Service due soon' },
  { value: 'warranty', label: 'Warranty ending soon' },
  { value: 'IN_REPAIR', label: 'In repair' },
  { value: 'OUT_OF_SERVICE', label: 'Out of service' },
  { value: 'ended', label: 'Retired or disposed of' },
] as const;

/** The query each view turns into. */
export const ASSET_VIEW_QUERIES: Record<string, Record<string, string>> = {
  '': {},
  serviceDue: { serviceDue: 'true' },
  warranty: { warrantyExpiring: 'true' },
  IN_REPAIR: { status: 'IN_REPAIR' },
  OUT_OF_SERVICE: { status: 'OUT_OF_SERVICE' },
  ended: { includeEnded: 'true' },
};

export const ASSET_STATUS_DIALOG_COPY: Record<AssetStatusMode, { title: string; label: string; button: string; reasonRequired: boolean; tone: 'primary' | 'danger'; done: string }> = {
  ACTIVE: { title: 'Put back in use', label: 'Note (optional)', button: 'Put back in use', reasonRequired: false, tone: 'primary', done: 'Asset is back in use.' },
  IN_REPAIR: { title: 'Mark as in repair', label: 'What is wrong? (optional)', button: 'Mark in repair', reasonRequired: false, tone: 'primary', done: 'Asset marked as in repair.' },
  OUT_OF_SERVICE: { title: 'Take out of service', label: 'Why is it out of service? (optional)', button: 'Take out of service', reasonRequired: false, tone: 'danger', done: 'Asset taken out of service.' },
  RETIRED: { title: 'Retire this asset', label: 'Why is it being retired?', button: 'Retire asset', reasonRequired: true, tone: 'danger', done: 'Asset retired.' },
  DISPOSED: { title: 'Record disposal', label: 'How was it disposed of?', button: 'Record disposal', reasonRequired: true, tone: 'danger', done: 'Disposal recorded.' },
};
