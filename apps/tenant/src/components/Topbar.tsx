'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ThemeButton, initialsOf } from '@growthplug-care/shared-ui';
import { usePermission } from '../lib/usePermission';
import { useAuthStore } from '../store/auth.store';
import { useCareHomeStore } from '../store/care-home.store';
import { CareHomeSwitcher } from './CareHomeSwitcher';

function useDismissOnOutsideClick(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const handler = (event: MouseEvent) => !ref.current?.contains(event.target as Node) && close();
    const key = (event: KeyboardEvent) => event.key === 'Escape' && close();
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', key);
    };
  }, [open, close]);
  return ref;
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const router = useRouter();
  const { profile, signOut } = useAuthStore();
  const { homes } = useCareHomeStore();
  const [addOpen, setAddOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const addRef = useDismissOnOutsideClick(addOpen, () => setAddOpen(false));
  const userRef = useDismissOnOutsideClick(userOpen, () => setUserOpen(false));
  const canAddRequirement = usePermission('compliance:create');
  const canAddTask = usePermission('task:create');

  async function leave() {
    await signOut();
    router.replace('/login/');
  }

  return (
    <header className="topbar">
      <button type="button" className="btn burger" onClick={onMenu} aria-label="Open the menu">☰</button>
      {homes.length > 1 ? (
        <CareHomeSwitcher />
      ) : homes.length === 1 ? (
        <strong>{homes[0].name}</strong>
      ) : null}
      <span className="grow" />
      {canAddRequirement || canAddTask ? (
        <div className="menu" ref={addRef}>
          <button type="button" className="btn accent" aria-haspopup="menu" aria-expanded={addOpen} onClick={() => setAddOpen((value) => !value)}>＋ Add new ▾</button>
          {addOpen ? (
            <div className="dropdown" role="menu">
              {canAddRequirement ? <Link role="menuitem" href="/compliance/new/" onClick={() => setAddOpen(false)}>Add a compliance requirement</Link> : null}
              {canAddTask ? <Link role="menuitem" href="/my-tasks/?new=1" onClick={() => setAddOpen(false)}>Add a task</Link> : null}
            </div>
          ) : null}
        </div>
      ) : null}
      <ThemeButton />
      <div className="menu" ref={userRef}>
        <button type="button" className="avatar" aria-haspopup="menu" aria-expanded={userOpen} aria-label="Your account" onClick={() => setUserOpen((value) => !value)}>
          {initialsOf(profile?.displayName ?? '')}
        </button>
        {userOpen ? (
          <div className="dropdown" role="menu">
            <div style={{ padding: '.6rem .8rem' }}><strong>{profile?.displayName}</strong><div className="muted small-text">{profile?.jobTitle ?? profile?.email}</div></div>
            <Link role="menuitem" href="/profile/" onClick={() => setUserOpen(false)}>My profile and security</Link>
            <button type="button" role="menuitem" onClick={leave}>Sign out</button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
