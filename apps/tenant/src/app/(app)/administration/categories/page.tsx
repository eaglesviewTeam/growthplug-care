'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ComplianceCategoryView } from '@growthplug-care/shared-types';
import { CheckboxField, StatusBadge, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<ComplianceCategoryView[]>([]);
  const [name, setName] = useState('');
  const load = useCallback(() => {
    services.compliance.categories().then(setCategories).catch((error) => toast(messageOf(error), 'error'));
  }, []);
  useEffect(load, [load]);

  async function add() {
    if (name.trim().length < 2) return toast('Type a name for the category.', 'error');
    try {
      await services.compliance.createCategory(name.trim());
      setName('');
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  async function setActive(category: ComplianceCategoryView, isActive: boolean) {
    try {
      await services.compliance.updateCategory(category.id, { isActive });
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  return (
    <div className="card" style={{ maxWidth: 720 }}>
      <p className="muted" style={{ marginTop: 0 }}>Different providers group their requirements differently. Add your own categories, or switch off the ones you do not use.</p>
      <div className="row" style={{ alignItems: 'flex-end', marginBottom: '1rem' }}>
        <div className="grow"><TextField label="New category" value={name} onChange={setName} /></div>
        <button type="button" className="btn primary" style={{ marginBottom: '.9rem' }} onClick={add}>Add</button>
      </div>
      <ul className="timeline">
        {categories.map((category) => (
          <li key={category.id}>
            <div className="grow"><strong>{category.name}</strong><div className="cell-sub">{category.requirementCount ?? 0} requirements</div></div>
            {!category.isActive ? <StatusBadge tone="n">Switched off</StatusBadge> : null}
            <CheckboxField label="In use" checked={category.isActive} onChange={(checked) => setActive(category, checked)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
