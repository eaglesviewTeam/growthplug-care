'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { DocumentCategoryView } from '@growthplug-care/shared-types';
import { CheckboxField, PageHeader, toast } from '@growthplug-care/shared-ui';
import { AddCategoryDialog } from '../../../../components/AddCategoryDialog';
import { QuizSettingsCard } from '../../../../components/documents/QuizSettingsCard';
import { services } from '../../../../lib/api';
import { useOrganisationPermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

/** The categories documents are filed under, and how policy quizzes are set up. */
export default function DocumentSettingsPage() {
  const canConfigure = useOrganisationPermission('document:configure');
  const [categories, setCategories] = useState<DocumentCategoryView[]>([]);
  const [adding, setAdding] = useState(false);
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
      <PageHeader title="Document settings" subtitle="How documents are grouped in the library, and how policy quizzes are set up." actions={<><Link href="/documents/" className="btn">Back</Link><button type="button" className="btn primary" onClick={() => setAdding(true)}>＋ Add category</button></>} />
      <div className="card flush">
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
      <QuizSettingsCard />
      <AddCategoryDialog
        open={adding}
        onClose={() => setAdding(false)}
        title="Add a document category"
        placeholder="e.g. Medication procedures"
        onSave={async (categoryName) => { await services.documents.categories.create({ name: categoryName }); toast('Category added.'); load(); }}
      />
    </>
  );
}
