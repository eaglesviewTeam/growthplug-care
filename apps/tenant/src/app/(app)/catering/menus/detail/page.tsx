'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { DAY_LABELS, MEAL_TYPE_LABELS, type MenuConflicts, type MenuDetail } from '@growthplug-care/shared-types';
import { ConfirmDialog, PageHeader, StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { MenuGrid } from '../../../../../components/catering/MenuGrid';
import { CONFLICT_KIND_LABELS, MENU_STATUS_TONES } from '../../../../../constants/catering';
import type { MenuItemForm } from '../../../../../interfaces/catering.interface';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';

const toForm = (menu: MenuDetail): MenuItemForm[] => menu.items.map((item) => ({ weekNumber: item.weekNumber, dayOfWeek: item.dayOfWeek, mealType: item.mealType, name: item.name, description: item.description ?? '', allergens: item.allergens, dietaryTags: item.dietaryTags }));

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [menu, setMenu] = useState<MenuDetail | null>(null);
  const [items, setItems] = useState<MenuItemForm[]>([]);
  const [dirty, setDirty] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<'publish' | 'archive' | null>(null);
  const [conflicts, setConflicts] = useState<MenuConflicts | null>(null);
  const [checking, setChecking] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    services.catering.menu(id).then((row) => { setMenu(row); setItems(toForm(row)); setDirty(false); }).catch((error) => setProblem(messageOf(error)));
  }, [id]);
  useEffect(load, [load]);

  async function save(): Promise<boolean> {
    setBusy(true);
    try {
      const saved = await services.catering.saveMenuItems(id, items.map((item) => ({ ...item, description: item.description || undefined })));
      setMenu(saved);
      setItems(toForm(saved));
      setDirty(false);
      toast('Menu saved.');
      return true;
    } catch (error) {
      toast(messageOf(error), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (dirty && !(await save())) return setConfirm(null);
    setBusy(true);
    try {
      setMenu(await services.catering.publishMenu(id));
      toast('Menu published. It replaces the previous menu for this home.');
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  async function archive() {
    setBusy(true);
    try {
      setMenu(await services.catering.archiveMenu(id));
      toast('Menu archived.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  async function checkConflicts() {
    setChecking(true);
    try {
      setConflicts(await services.catering.menuConflicts(id));
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setChecking(false);
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/catering/menus/">Back to menus</Link></p></div>;
  if (!menu) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 320 }} /></div>;

  const { permissions } = menu;
  return (
    <>
      <PageHeader
        title={menu.name}
        subtitle={`${menu.careHomeName} · from ${formatDate(menu.startDate)}${menu.endDate ? ` to ${formatDate(menu.endDate)}` : ''} · ${menu.cycleWeeks} week${menu.cycleWeeks === 1 ? '' : 's'}`}
        actions={
          <>
            <Link href="/catering/menus/" className="btn">Back</Link>
            {permissions.canEdit ? <button type="button" className="btn" onClick={save} disabled={busy || !dirty}>Save changes</button> : null}
            {permissions.canPublish ? <button type="button" className="btn primary" onClick={() => setConfirm('publish')} disabled={busy}>Publish</button> : null}
            {menu.status !== 'ARCHIVED' && menu.status === 'PUBLISHED' ? <button type="button" className="btn danger" onClick={() => setConfirm('archive')} disabled={busy}>Archive</button> : null}
          </>
        }
      />
      <div className="card" style={{ marginBottom: '1rem' }}>
        <StatusFrom map={MENU_STATUS_TONES} value={menu.status} />{' '}
        <span className="muted small-text">{menu.status === 'DRAFT' ? 'Only you and other editors can see a draft working. Publish it to take it live.' : menu.status === 'PUBLISHED' ? `Live since ${formatDate(menu.publishedAt)}. A published menu cannot be changed: make a new menu instead.` : 'This menu is no longer in use.'}</span>
        {dirty ? <div className="alert a" role="status" style={{ marginTop: '.8rem' }}>You have changes that are not saved yet.</div> : null}
      </div>
      <MenuGrid items={items} cycleWeeks={menu.cycleWeeks} editable={permissions.canEdit} onChange={(next) => { setItems(next); setDirty(true); }} />

      <div className="card" style={{ marginTop: '1rem' }}>
        <h3 style={{ marginTop: 0 }}>Who cannot have which dish</h3>
        <p className="muted small-text">Checks every dish against the residents’ allergies, textures and diets. Names are first name and initial only.</p>
        <button type="button" className="btn" onClick={checkConflicts} disabled={checking || dirty}>{checking ? 'Checking…' : 'Check this menu against residents’ diets'}</button>
        {dirty ? <span className="muted small-text"> Save your changes first.</span> : null}
        {conflicts ? (
          conflicts.totalConflicts === 0 ? <div className="alert g" role="status" style={{ marginTop: '1rem' }}>✓ No clashes found.</div> : (
            <div className="stack" style={{ marginTop: '1rem' }}>
              <div className="alert r" role="status">{conflicts.totalConflicts} clash{conflicts.totalConflicts === 1 ? '' : 'es'} found in {conflicts.items.length} dish{conflicts.items.length === 1 ? '' : 'es'}.</div>
              {conflicts.items.map((item) => (
                <section key={item.itemId} className="card" style={{ padding: '.9rem' }}>
                  <h4 style={{ margin: '0 0 .5rem' }}>{menu.cycleWeeks > 1 ? `Week ${item.weekNumber}, ` : ''}{DAY_LABELS[item.dayOfWeek - 1]} {MEAL_TYPE_LABELS[item.mealType].toLowerCase()}: {item.name}</h4>
                  <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                    {item.residents.map((resident) => (
                      <li key={resident.residentId}>
                        <Link href={`/catering/dietary/detail/?id=${resident.residentId}`}><strong>{resident.name}</strong></Link> <span className="muted small-text">{resident.room ?? 'No room'}</span>
                        <div className="row" style={{ gap: '.3rem', flexWrap: 'wrap', marginTop: '.2rem' }}>{resident.conflicts.map((conflict) => <span key={conflict.detail} className="badge r" style={{ whiteSpace: 'normal' }}>{CONFLICT_KIND_LABELS[conflict.kind]}: {conflict.detail}</span>)}</div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )
        ) : null}
      </div>

      <ConfirmDialog open={confirm === 'publish'} title="Publish this menu?" message="It goes live straight away and replaces the published menu for this home. Published menus cannot be edited." confirmLabel="Publish" busy={busy} onConfirm={publish} onCancel={() => setConfirm(null)} />
      <ConfirmDialog open={confirm === 'archive'} title="Archive this menu?" message="The kitchen will no longer see it. Archive a menu only when another one is ready to replace it." confirmLabel="Archive" danger busy={busy} onConfirm={archive} onCancel={() => setConfirm(null)} />
    </>
  );
}

export default function MenuDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
