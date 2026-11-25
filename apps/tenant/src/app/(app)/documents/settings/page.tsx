'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { DocumentCategoryView } from '@growthplug-care/shared-types';
import { CheckboxField, PageHeader, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../../../lib/api';
import { useOrganisationPermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

/** The categories documents are filed under. */
export default function DocumentSettingsPage() {
  const canConfigure = useOrganisationPermission('document:configure');
  const [categories, setCategories] = useState<DocumentCategoryView[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    services.documents.categories.list().then(setCategories).catch((error) => toast(messageOf(error), 'error'));
  }, []);
  useEffect(load, [load]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      toast(done);
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!canConfigure) return <div className="card empty"><strong>You do not have permission to change document categories.</strong><p><Link href="/documents/">Back to documents</Link></p></div>;

  return (
    <>
      <PageHeader title="Document categories" subtitle="How documents are grouped in the library." actions={<Link href="/documents/" className="btn">Back</Link>} />
      <div className="card">
        <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: 1, minWidth: 220 }}><TextField label="New category" value={name} onChange={setName} placeholder="e.g. Medication procedures" /></div>
          <button type="button" className="btn primary" disabled={busy || name.trim().length < 2} onClick={() => run(async () => { await services.documents.categories.create({ name: name.trim() }); setName(''); }, 'Category added.')}>Add</button>
        </div>
      </div>
      <div className="card flush" style={{ marginTop: '1rem' }}>
        <ul className="timeline" style={{ margin: '1rem' }}>
          {categories.map((category) => (
            <li key={category.id}>
              <div className="row between" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
                <div><strong>{category.name}</strong><div className="cell-sub">{category.documentCount} document{category.documentCount === 1 ? '' : 's'}</div></div>
                <div className="row" style={{ gap: '.75rem', flexWrap: 'wrap' }}>
                  <CheckboxField label="In use" checked={category.isActive} disabled={busy} onChange={(isActive) => run(() => services.documents.categories.update(category.id, { name: category.name, isActive }), isActive ? 'Category switched on.' : 'Category switched off.')} />
                  <button type="button" className="btn small danger" disabled={busy || category.documentCount > 0} title={category.documentCount ? 'Documents are filed here' : undefined} onClick={() => run(() => services.documents.categories.remove(category.id), 'Category removed.')}>Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
