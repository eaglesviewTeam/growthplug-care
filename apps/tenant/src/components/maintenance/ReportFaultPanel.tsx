'use client';

import { useEffect, useRef, useState } from 'react';
import type { AssetSummary, WorkOrderCreated } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_REPORT_FORM, FAULT_PRIORITY_OPTIONS } from '../../constants/maintenance';
import type { ReportFaultForm } from '../../interfaces/maintenance.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface ReportFaultPanelProps {
  /** Filled in when reporting from an asset's page. */
  seed?: { careHomeId: string; assetId: string; assetName: string };
  onClose: () => void;
  onReported: (created: WorkOrderCreated, canOpen: boolean) => void;
}

/** The quickest way for any member of staff to tell the maintenance team something is broken. */
export function ReportFaultPanel({ seed, onClose, onReported }: ReportFaultPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const canViewAssets = usePermission('asset:view');
  const [form, setForm] = useState<ReportFaultForm>({ ...EMPTY_REPORT_FORM, careHomeId: seed?.careHomeId ?? (contextHomeId || (homes.length === 1 ? homes[0].id : '')), assetId: seed?.assetId ?? '' });
  const [assets, setAssets] = useState<AssetSummary[]>([]);
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const canView = usePermission('maintenance:view', form.careHomeId || undefined);
  const set = (key: keyof ReportFaultForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!canViewAssets || seed || !form.careHomeId) return setAssets([]);
    services.assets.list({ careHomeId: form.careHomeId, limit: 100 }).then((result) => setAssets(result.data)).catch(() => setAssets([]));
  }, [canViewAssets, seed, form.careHomeId]);

  async function save() {
    const found = validateFields({ ...form }, { careHomeId: [rules.required('The care home')], title: [rules.minLength(3, 'What is wrong')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const created = await services.maintenance.create({ careHomeId: form.careHomeId, type: 'REACTIVE', title: form.title, location: form.location, description: form.description, priority: form.priority, ...(form.assetId ? { assetId: form.assetId } : {}) });
      if (photo) {
        const upload = new FormData();
        upload.append('title', `Photo for ${created.reference}`);
        upload.append('linkedEntityType', 'WorkOrder');
        upload.append('linkedEntityId', created.id);
        upload.append('file', photo);
        await services.evidence.upload(upload).catch(() => toast('The fault was reported, but the photo could not be added.', 'error'));
      }
      toast(`Fault ${created.reference} reported.`);
      onReported(created, canView);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Report a fault"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button></>}
    >
      <p className="muted small-text" style={{ marginTop: 0 }}>Tell us what is broken or unsafe. The maintenance team is told straight away, and urgent faults go to the home manager too.</p>
      {seed ? <p><strong>{seed.assetName}</strong></p> : <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required />}
      <TextField label="What is wrong?" value={form.title} onChange={set('title')} error={errors['title']} required placeholder="e.g. Hot water not working" autoComplete="off" />
      <TextField label="Where is it?" value={form.location} onChange={set('location')} placeholder="e.g. Room 12 bathroom" />
      {!seed && canViewAssets && assets.length ? <SelectField label="Which asset? (if you know)" value={form.assetId} onChange={set('assetId')} options={assets.map((asset) => ({ value: asset.id, label: `${asset.name} (${asset.reference})` }))} placeholder="Not sure" /> : null}
      <SelectField label="How urgent is it?" value={form.priority} onChange={set('priority')} options={FAULT_PRIORITY_OPTIONS} />
      <TextAreaField label="Anything else we should know?" value={form.description} onChange={set('description')} rows={3} />
      <div className="field">
        <label htmlFor="fault-photo">Photo (optional)</label>
        <input id="fault-photo" ref={photoInput} type="file" accept="image/*" capture="environment" onChange={(event) => setPhoto(event.target.files?.[0] ?? null)} />
        {photo ? <span className="hint">{photo.name}</span> : null}
      </div>
    </SideSlider>
  );
}
