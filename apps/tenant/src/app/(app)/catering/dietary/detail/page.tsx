'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ALLERGENS, type DietaryEntryView } from '@growthplug-care/shared-types';
import { CheckboxField, PageHeader, SelectField, TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import { AllergenChips } from '../../../../../components/catering/AllergenChips';
import { MultiCheckField } from '../../../../../components/catering/MultiCheckField';
import { ALLERGEN_OPTIONS, DIET_TYPE_OPTIONS, EMPTY_DIETARY_FORM, FLUID_OPTIONS, TEXTURE_OPTIONS } from '../../../../../constants/catering';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';

type DietaryForm = typeof EMPTY_DIETARY_FORM;
const KNOWN = new Set<string>(ALLERGENS);

const toForm = (entry: DietaryEntryView): DietaryForm => {
  const profile = entry.profile;
  return {
    dietType: profile?.dietType ?? '',
    textureLevel: profile?.textureLevel ?? '',
    fluidLevel: profile?.fluidLevel ?? '',
    allergens: (profile?.allergens ?? []).filter((value) => KNOWN.has(value)),
    otherAllergens: (profile?.allergens ?? []).filter((value) => !KNOWN.has(value)).join(', '),
    likes: profile?.likes ?? '',
    dislikes: profile?.dislikes ?? '',
    supportNeeded: profile?.supportNeeded ?? '',
    isVegetarian: profile?.isVegetarian ?? false,
    isHalal: profile?.isHalal ?? false,
    notes: profile?.notes ?? '',
  };
};

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [entry, setEntry] = useState<DietaryEntryView | null>(null);
  const [form, setForm] = useState<DietaryForm>(EMPTY_DIETARY_FORM);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const canEditCatering = usePermission('catering:edit', entry?.careHomeId);
  const canEditResident = usePermission('resident:edit', entry?.careHomeId);
  const canEdit = canEditCatering || canEditResident;
  const set = <K extends keyof DietaryForm>(key: K, value: DietaryForm[K]) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!id) return;
    services.catering.dietaryProfile(id).then((row) => { setEntry(row); setForm(toForm(row)); }).catch((error) => setProblem(messageOf(error)));
  }, [id]);

  async function save() {
    setBusy(true);
    try {
      const other = form.otherAllergens.split(',').map((value) => value.trim()).filter(Boolean);
      const saved = await services.catering.saveDietaryProfile(id, {
        dietType: form.dietType || undefined,
        textureLevel: form.textureLevel || undefined,
        fluidLevel: form.fluidLevel || undefined,
        allergens: [...form.allergens, ...other],
        likes: form.likes.trim() || undefined,
        dislikes: form.dislikes.trim() || undefined,
        supportNeeded: form.supportNeeded.trim() || undefined,
        isVegetarian: form.isVegetarian,
        isHalal: form.isHalal,
        notes: form.notes.trim() || undefined,
      });
      setEntry(saved);
      setForm(toForm(saved));
      toast('Diet saved.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/catering/">Back to the meal board</Link></p></div>;
  if (!entry) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 320 }} /></div>;

  return (
    <>
      <PageHeader
        title={`${entry.name}: diet`}
        subtitle={`${entry.room ?? 'No room'} · ${entry.careHomeName}${entry.profile?.reviewedAt ? ` · last reviewed ${formatDate(entry.profile.reviewedAt)}` : ''}`}
        actions={<><Link href="/catering/" className="btn">Back</Link>{canEdit ? <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save the diet'}</button> : null}</>}
      />
      {!entry.hasProfile ? <div className="alert a" role="status">No diet has been recorded for this resident yet.</div> : null}
      {canEdit ? (
        <div className="card">
          <div className="form-grid">
            <SelectField label="Diet" value={form.dietType} onChange={(value) => set('dietType', value)} options={DIET_TYPE_OPTIONS} placeholder="Standard" />
            <SelectField label="Food texture" value={form.textureLevel} onChange={(value) => set('textureLevel', value)} options={TEXTURE_OPTIONS} placeholder="Not set" />
            <SelectField label="Drinks" value={form.fluidLevel} onChange={(value) => set('fluidLevel', value)} options={FLUID_OPTIONS} placeholder="Not set" />
          </div>
          <MultiCheckField label="Allergies" options={ALLERGEN_OPTIONS} selected={form.allergens} onChange={(value) => set('allergens', value)} />
          <TextField label="Other allergies or foods to avoid" value={form.otherAllergens} onChange={(value) => set('otherAllergens', value)} hint="Separate with commas, e.g. strawberries, kiwi" />
          <div className="row" style={{ gap: '1.5rem', flexWrap: 'wrap' }}>
            <CheckboxField label="Vegetarian" checked={form.isVegetarian} onChange={(checked) => set('isVegetarian', checked)} />
            <CheckboxField label="Halal" checked={form.isHalal} onChange={(checked) => set('isHalal', checked)} />
          </div>
          <div className="form-grid">
            <TextAreaField label="Likes" value={form.likes} onChange={(value) => set('likes', value)} rows={3} maxLength={1000} />
            <TextAreaField label="Dislikes" value={form.dislikes} onChange={(value) => set('dislikes', value)} rows={3} maxLength={1000} />
          </div>
          <TextAreaField label="Help needed at meals" value={form.supportNeeded} onChange={(value) => set('supportNeeded', value)} rows={2} maxLength={1000} />
          <TextAreaField label="Other kitchen notes" value={form.notes} onChange={(value) => set('notes', value)} rows={2} maxLength={1000} />
        </div>
      ) : (
        <div className="card stack" style={{ gap: '.8rem' }}>
          <div><div className="muted small-text">Allergies</div><AllergenChips allergens={entry.profile?.allergens ?? []} empty="None recorded" /></div>
          <div className="grid auto" style={{ gap: '1rem' }}>
            <div><div className="muted small-text">Diet</div><strong>{entry.profile?.dietType ?? 'Standard'}</strong></div>
            <div><div className="muted small-text">Food texture</div><strong>{TEXTURE_OPTIONS.find((option) => option.value === entry.profile?.textureLevel)?.label ?? 'Not set'}</strong></div>
            <div><div className="muted small-text">Drinks</div><strong>{FLUID_OPTIONS.find((option) => option.value === entry.profile?.fluidLevel)?.label ?? 'Not set'}</strong></div>
            <div><div className="muted small-text">Vegetarian / halal</div><strong>{[entry.profile?.isVegetarian ? 'Vegetarian' : '', entry.profile?.isHalal ? 'Halal' : ''].filter(Boolean).join(', ') || 'No'}</strong></div>
          </div>
          {entry.profile?.supportNeeded ? <div><div className="muted small-text">Help needed</div>{entry.profile.supportNeeded}</div> : null}
          {entry.profile?.likes ? <div><div className="muted small-text">Likes</div>{entry.profile.likes}</div> : null}
          {entry.profile?.dislikes ? <div><div className="muted small-text">Dislikes</div>{entry.profile.dislikes}</div> : null}
        </div>
      )}
    </>
  );
}

export default function DietaryDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
