'use client';

import { useState } from 'react';
import { SideSlider, TextField } from '@growthplug-care/shared-ui';
import type { CategoryPanelProps } from '../../../interfaces/care-form.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

/** Adds, renames and removes assessment categories. Organisation categories are shared by every home. */
export function CategoryPanel({ careHomeId, categories, onChange, onClose }: CategoryPanelProps) {
  const [name, setName] = useState('');
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
      onChange(await services.careForms.categories(careHomeId || undefined));
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  return (
    <SideSlider title="Assessment categories" open onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Done</button>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <TextField label="New category" value={name} onChange={setName} />
      <button type="button" className="btn primary" disabled={name.trim().length < 2} onClick={() => run(async () => { await services.careForms.createCategory({ name, ...(careHomeId ? { careHomeId } : {}) }); setName(''); })}>Add category</button>
      <ul className="timeline">
        {categories.map((category) => {
          const own = (category.careHomeId ?? '') === careHomeId;
          const value = names[category.id] ?? category.name;
          return (
            <li key={category.id} style={{ display: 'block' }}>
              <TextField label={`${category.formCount} form${category.formCount === 1 ? '' : 's'}${own ? '' : ' · shared by the organisation'}`} value={value} onChange={(next) => setNames({ ...names, [category.id]: next })} disabled={!own} />
              {own ? (
                <div className="row">
                  <button type="button" className="btn small" disabled={value === category.name} onClick={() => run(() => services.careForms.updateCategory(category.id, { name: value }))}>Rename</button>
                  <button type="button" className="btn small danger" disabled={category.formCount > 0} onClick={() => run(() => services.careForms.removeCategory(category.id))}>Remove</button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </SideSlider>
  );
}
