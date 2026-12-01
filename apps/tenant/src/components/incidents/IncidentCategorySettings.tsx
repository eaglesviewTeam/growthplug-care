'use client';

import { useCallback, useEffect, useState } from 'react';
import type { IncidentCategoryView } from '@growthplug-care/shared-types';
import { StatusBadge, TextField, toast } from '@growthplug-care/shared-ui';
import { AddCategoryDialog } from '../AddCategoryDialog';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** The list of categories people choose from when reporting. */
export function IncidentCategorySettings() {
  const [categories, setCategories] = useState<IncidentCategoryView[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [editName, setEditName] = useState('');

  const load = useCallback(() => {
    services.incidents.categories(true).then(setCategories).catch((error) => toast(messageOf(error), 'error')).finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  async function run(action: () => Promise<unknown>, message: string) {
    try {
      await action();
      toast(message);
      setEditingId('');
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  return (
    <div className="card">
      <div className="row between">
        <h3 style={{ margin: 0 }}>Incident categories</h3>
        <button type="button" className="btn primary" onClick={() => setAdding(true)}>＋ Add category</button>
      </div>
      <p className="muted small-text">What people choose from when they report. Switch one off to hide it from new reports; old reports keep their label.</p>
      {loading ? <div className="skeleton" style={{ height: 80 }} /> : (
        <ul className="timeline">
          {categories.map((category) => (
            <li key={category.id}>
              <div className="grow">
                {editingId === category.id ? <TextField label="Category name" value={editName} onChange={setEditName} maxLength={80} /> : <strong>{category.name}</strong>}
              </div>
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                {!category.isActive ? <StatusBadge tone="n">Switched off</StatusBadge> : null}
                {editingId === category.id ? (
                  <>
                    <button type="button" className="btn small primary" onClick={() => run(() => services.incidents.updateCategory(category.id, { name: editName }), 'Category renamed.')}>Save</button>
                    <button type="button" className="btn small" onClick={() => setEditingId('')}>Cancel</button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn small" onClick={() => { setEditingId(category.id); setEditName(category.name); }}>Rename</button>
                    <button type="button" className="btn small" onClick={() => run(() => services.incidents.updateCategory(category.id, { isActive: !category.isActive }), category.isActive ? 'Category switched off.' : 'Category switched on.')}>{category.isActive ? 'Switch off' : 'Switch on'}</button>
                    <button type="button" className="btn small danger" onClick={() => run(() => services.incidents.deleteCategory(category.id), 'Category removed.')}>Remove</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <AddCategoryDialog
        open={adding}
        onClose={() => setAdding(false)}
        title="Add an incident category"
        placeholder="e.g. Choking"
        onSave={async (name) => { await services.incidents.createCategory({ name }); toast('Category added.'); load(); }}
      />
    </div>
  );
}
