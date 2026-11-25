'use client';

import { useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField } from '@growthplug-care/shared-ui';
import { ALLERGEN_OPTIONS, DAY_OPTIONS, DIETARY_TAG_OPTIONS, MEAL_OPTIONS } from '../../constants/catering';
import type { MenuItemForm } from '../../interfaces/catering.interface';
import { MultiCheckField } from './MultiCheckField';

interface DishPanelProps {
  dish: MenuItemForm;
  cycleWeeks: number;
  isNew: boolean;
  onClose: () => void;
  onSave: (dish: MenuItemForm) => void;
  onRemove?: () => void;
}

/** Adds or changes one dish. Allergens and tags come from fixed lists so the kitchen board and conflict checks can rely on them. */
export function DishPanel({ dish, cycleWeeks, isNew, onClose, onSave, onRemove }: DishPanelProps) {
  const [form, setForm] = useState<MenuItemForm>(dish);
  const [error, setError] = useState('');
  const set = <K extends keyof MenuItemForm>(key: K, value: MenuItemForm[K]) => setForm((current) => ({ ...current, [key]: value }));

  function save() {
    if (form.name.trim().length < 2) return setError('Give the dish a name.');
    onSave({ ...form, name: form.name.trim(), description: form.description.trim() });
  }

  return (
    <SideSlider
      title={isNew ? 'Add a dish' : 'Change the dish'}
      open
      onClose={onClose}
      footer={<>{onRemove ? <button type="button" className="btn danger" onClick={onRemove}>Remove</button> : null}<button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save}>{isNew ? 'Add to the menu' : 'Done'}</button></>}
    >
      <div className="form-grid">
        {cycleWeeks > 1 ? <SelectField label="Week" value={String(form.weekNumber)} onChange={(value) => set('weekNumber', Number(value))} options={Array.from({ length: cycleWeeks }, (_, index) => ({ value: String(index + 1), label: `Week ${index + 1}` }))} /> : null}
        <SelectField label="Day" value={String(form.dayOfWeek)} onChange={(value) => set('dayOfWeek', Number(value))} options={DAY_OPTIONS} />
        <SelectField label="Meal" value={form.mealType} onChange={(value) => set('mealType', value)} options={MEAL_OPTIONS} />
      </div>
      <TextField label="Dish" value={form.name} onChange={(value) => set('name', value)} error={error} required maxLength={120} />
      <TextAreaField label="Description (optional)" value={form.description} onChange={(value) => set('description', value)} rows={2} maxLength={500} />
      <MultiCheckField label="Contains these allergens" options={ALLERGEN_OPTIONS} selected={form.allergens} onChange={(value) => set('allergens', value)} />
      <MultiCheckField label="This dish is" options={DIETARY_TAG_OPTIONS} selected={form.dietaryTags} onChange={(value) => set('dietaryTags', value)} />
    </SideSlider>
  );
}
