'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ComplianceCategoryView } from '@growthplug-care/shared-types';
import { CheckboxField, StatusBadge, toast } from '@growthplug-care/shared-ui';
import { AddCategoryDialog } from '../../../../components/AddCategoryDialog';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<ComplianceCategoryView[]>([]);
  const [adding, setAdding] = useState(false);
  const load = useCallback(() => {
    services.compliance.categories().then(setCategories).catch((error) => toast(messageOf(error), 'error'));
  }, []);
  useEffect(load, [load]);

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
      <div className="row between" style={{ alignItems: 'flex-start', marginBottom: '1rem' }}>
        <p className="muted grow" style={{ margin: 0 }}>Different providers group their requirements differently. Add your own categories, or switch off the ones you do not use.</p>
        <button type="button" className="btn primary" onClick={() => setAdding(true)}>＋ Add category</button>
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
      <AddCategoryDialog
        open={adding}
        onClose={() => setAdding(false)}
        title="Add a compliance category"
        onSave={async (name) => { await services.compliance.createCategory(name); toast('Category added.'); load(); }}
      />
    </div>
  );
}
