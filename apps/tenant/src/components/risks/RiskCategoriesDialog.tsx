'use client';

import { useCallback, useEffect, useState } from 'react';
import type { RiskCategoryView } from '@growthplug-care/shared-types';
import { ModalDialog, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

/** Add or remove the risk categories a care home can choose from. A category in use cannot be removed. */
export function RiskCategoriesDialog({ careHomeId, onClose }: { careHomeId?: string; onClose: () => void }) {
  const canEdit = usePermission('risk:edit');
  const [categories, setCategories] = useState<RiskCategoryView[]>([]);
  const [name, setName] = useState('');
  const load = useCallback(() => { services.risks.categories(careHomeId).then(setCategories).catch((error) => toast(messageOf(error), 'error')); }, [careHomeId]);
  useEffect(load, [load]);

  async function add() {
    if (name.trim().length < 2) return;
    try { await services.risks.addCategory(name.trim(), careHomeId); setName(''); load(); } catch (error) { toast(messageOf(error), 'error'); }
  }
  async function remove(id: string) {
    try { await services.risks.removeCategory(id); load(); } catch (error) { toast(messageOf(error), 'error'); }
  }

  return (
    <ModalDialog open title="Risk categories" onClose={onClose} footer={<button type="button" className="btn primary" onClick={onClose}>Done</button>}>
      <ul className="plain-list">
        {categories.map((category) => (
          <li key={category.id} className="row between"><span>{category.name}{category.careHomeId ? <span className="cell-sub"> · this home only</span> : null}</span>{canEdit ? <button type="button" className="btn small" onClick={() => remove(category.id)}>Remove</button> : null}</li>
        ))}
      </ul>
      {canEdit ? (
        <div className="row" style={{ alignItems: 'flex-end', gap: '.5rem' }}>
          <div className="grow"><TextField label="New category" value={name} onChange={setName} maxLength={80} /></div>
          <button type="button" className="btn primary" onClick={add}>Add</button>
        </div>
      ) : null}
    </ModalDialog>
  );
}
