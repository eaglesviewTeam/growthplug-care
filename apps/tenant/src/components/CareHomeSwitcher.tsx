'use client';

import { useEffect, useRef, useState } from 'react';
import { ALL_CARE_HOMES_LABEL } from '../constants/care-home';
import { useCareHomeStore } from '../store/care-home.store';

/** The care-home picker, built on the same menu and dropdown styling as the other top bar menus. */
export function CareHomeSwitcher() {
  const { homes, careHomeId, setCareHomeId } = useCareHomeStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => !ref.current?.contains(event.target as Node) && setOpen(false);
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const options = [{ id: '', name: ALL_CARE_HOMES_LABEL }, ...homes];
  const current = options.find((option) => option.id === careHomeId) ?? options[0];

  function choose(id: string) {
    setCareHomeId(id);
    setOpen(false);
  }

  return (
    <div className="menu" ref={ref}>
      <button type="button" className="btn home-switcher" aria-haspopup="listbox" aria-expanded={open} aria-label={`Care home: ${current.name}`} onClick={() => setOpen((value) => !value)}>
        <span className="home-switcher-name">{current.name}</span> ▾
      </button>
      {open ? (
        <div className="dropdown home-list" role="listbox" aria-label="Care home">
          {options.map((option) => (
            <button key={option.id || 'all'} type="button" role="option" aria-selected={option.id === careHomeId} onClick={() => choose(option.id)}>
              <span className="home-check" aria-hidden="true">{option.id === careHomeId ? '✓' : ''}</span>{option.name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
