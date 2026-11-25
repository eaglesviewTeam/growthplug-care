'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { AssetDetail, AssetSummary, UserView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { ASSET_CATEGORY_OPTIONS, ASSET_CONDITION_OPTIONS, EMPTY_ASSET_FORM } from '../../constants/assets';
import type { AssetFormValues } from '../../interfaces/asset.interface';
import { services } from '../../lib/api';
import { useOrganisationPermission, usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface AssetPanelProps {
  /** Present when editing; the home cannot be changed after an asset is registered. */
  asset?: AssetDetail;
  onClose: () => void;
  onSaved: (asset: AssetDetail) => void;
}

const day = (value: string | null) => (value ? value.slice(0, 10) : '');
const NO_HOME = 'ORGANISATION';

/** Registers or edits an asset in plain words. */
export function AssetPanel({ asset, onClose, onSaved }: AssetPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const canViewUsers = usePermission('user:view');
  const canCreateForOrganisation = useOrganisationPermission('asset:create');
  const [form, setForm] = useState<AssetFormValues>(
    asset
      ? { ...EMPTY_ASSET_FORM, careHomeId: asset.careHomeId ?? NO_HOME, category: asset.category, name: asset.name, location: asset.location ?? '', parentAssetId: asset.parentAssetId ?? '', manufacturer: asset.manufacturer ?? '', modelName: asset.modelName ?? '', serialNumber: asset.serialNumber ?? '', purchaseDate: day(asset.purchaseDate), purchaseCost: asset.purchaseCost === null ? '' : String(asset.purchaseCost), supplierId: asset.supplierId ?? '', warrantyExpiry: day(asset.warrantyExpiry), condition: asset.condition ?? '', nextServiceDue: day(asset.nextServiceDue), ownerId: asset.ownerId ?? '', notes: asset.notes ?? '' }
      : { ...EMPTY_ASSET_FORM, careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : '') },
  );
  const [parents, setParents] = useState<AssetSummary[]>([]);
  const [people, setPeople] = useState<UserView[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof AssetFormValues) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const homeId = form.careHomeId === NO_HOME ? '' : form.careHomeId;

  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);

  // Only assets in the same home can contain this one.
  useEffect(() => {
    if (!form.careHomeId) return setParents([]);
    services.assets
      .list({ ...(homeId ? { careHomeId: homeId } : {}), limit: 100 })
      .then((result) => setParents(result.data.filter((candidate) => candidate.id !== asset?.id && (homeId || candidate.careHomeId === null))))
      .catch(() => setParents([]));
  }, [form.careHomeId, homeId, asset?.id]);

  async function save() {
    const found = validateFields({ ...form }, { careHomeId: asset ? [] : [rules.required('The care home')], category: [rules.required('The kind of asset')], name: [rules.minLength(2, 'The name')] });
    if (form.purchaseCost && !(Number(form.purchaseCost) >= 0)) found['purchaseCost'] = 'Enter the cost as a number, for example 250.';
    setErrors(found);
    if (Object.keys(found).length) return;
    const payload: Record<string, unknown> = {
      category: form.category,
      name: form.name,
      location: form.location,
      manufacturer: form.manufacturer,
      modelName: form.modelName,
      serialNumber: form.serialNumber,
      supplierId: form.supplierId,
      condition: form.condition,
      notes: form.notes,
      ...(form.purchaseDate ? { purchaseDate: form.purchaseDate } : {}),
      ...(form.purchaseCost ? { purchaseCost: Number(form.purchaseCost) } : {}),
      ...(form.warrantyExpiry ? { warrantyExpiry: form.warrantyExpiry } : {}),
      ...(form.nextServiceDue ? { nextServiceDue: form.nextServiceDue } : {}),
    };
    setBusy(true);
    try {
      let saved: AssetDetail;
      if (asset) saved = await services.assets.update(asset.id, { ...payload, parentAssetId: form.parentAssetId, ownerId: form.ownerId });
      else saved = await services.assets.create({ ...payload, ...(homeId ? { careHomeId: homeId } : {}), ...(form.parentAssetId ? { parentAssetId: form.parentAssetId } : {}), ...(form.ownerId ? { ownerId: form.ownerId } : {}) });
      toast(asset ? 'Asset saved.' : `Asset ${saved.reference} registered.`);
      onSaved(saved);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const homeOptions = [...(canCreateForOrganisation ? [{ value: NO_HOME, label: 'Whole organisation (not in one home)' }] : []), ...homes.map((home) => ({ value: home.id, label: home.name }))];

  return (
    <SideSlider
      title={asset ? 'Edit asset' : 'Register an asset'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : asset ? 'Save changes' : 'Register asset'}</button></>}
    >
      {asset ? (
        <p className="muted small-text" style={{ marginTop: 0 }}>{asset.careHomeName ?? 'Whole organisation'}. The home cannot be changed after an asset is registered.</p>
      ) : (
        <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homeOptions} placeholder="Choose a home" error={errors['careHomeId']} required />
      )}
      <div className="form-grid">
        <SelectField label="What kind of asset is it?" value={form.category} onChange={set('category')} options={ASSET_CATEGORY_OPTIONS} placeholder="Choose one" error={errors['category']} required />
        <SelectField label="Condition" value={form.condition} onChange={set('condition')} options={ASSET_CONDITION_OPTIONS} placeholder="Not recorded" />
      </div>
      <TextField label="Name" value={form.name} onChange={set('name')} error={errors['name']} required placeholder="e.g. Passenger lift" autoComplete="off" />
      <div className="form-grid">
        <TextField label="Where is it?" value={form.location} onChange={set('location')} placeholder="e.g. First floor corridor" />
        <SelectField label="Part of" value={form.parentAssetId} onChange={set('parentAssetId')} options={parents.map((parent) => ({ value: parent.id, label: `${parent.name} (${parent.reference})` }))} placeholder="Not part of another asset" hint="For example a lift inside a building." />
      </div>
      <div className="form-grid">
        <TextField label="Made by" value={form.manufacturer} onChange={set('manufacturer')} />
        <TextField label="Model" value={form.modelName} onChange={set('modelName')} />
      </div>
      <TextField label="Serial number" value={form.serialNumber} onChange={set('serialNumber')} autoComplete="off" />
      <div className="form-grid">
        <TextField label="Date bought" type="date" value={form.purchaseDate} onChange={set('purchaseDate')} />
        <TextField label="Cost (£)" type="number" value={form.purchaseCost} onChange={set('purchaseCost')} error={errors['purchaseCost']} />
      </div>
      <div className="form-grid">
        <TextField label="Warranty ends" type="date" value={form.warrantyExpiry} onChange={set('warrantyExpiry')} />
        <TextField label="Next service due" type="date" value={form.nextServiceDue} onChange={set('nextServiceDue')} hint="Planned schedules keep this up to date." />
      </div>
      <TextField label="Supplier" value={form.supplierId} onChange={set('supplierId')} hint="Name or reference. Supplier records are kept under Procurement." />
      {canViewUsers ? <SelectField label="Who looks after it?" value={form.ownerId} onChange={set('ownerId')} options={people.map((person) => ({ value: person.id, label: person.displayName }))} placeholder="Nobody in particular" hint="They are reminded when its service or warranty is due." /> : null}
      <TextAreaField label="Notes" value={form.notes} onChange={set('notes')} rows={3} />
    </SideSlider>
  );
}
