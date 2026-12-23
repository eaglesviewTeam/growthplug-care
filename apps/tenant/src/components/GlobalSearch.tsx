'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { SEARCH_GROUP_LABELS, SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH, type SearchResults } from '@growthplug-care/shared-types';
import { SEARCH_PAUSE_MILLISECONDS } from '../constants/search';
import { services } from '../lib/api';

/** The search bar in the top bar: looks through the records the person can open and links straight to them. */
export function GlobalSearch() {
  const pathname = usePathname();
  const panelId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const words = text.trim();
  const ready = words.length >= SEARCH_MIN_LENGTH;

  useEffect(() => {
    setOpen(false);
    setText('');
  }, [pathname]);

  // Wait for a pause in typing, and ignore an answer that arrives after the words have changed.
  useEffect(() => {
    if (!ready) { setResults(null); setSearching(false); setFailed(false); return; }
    setSearching(true);
    let cancelled = false;
    const timer = setTimeout(() => {
      services.search.find(words)
        .then((found) => { if (!cancelled) { setResults(found); setFailed(false); } })
        .catch(() => { if (!cancelled) { setResults(null); setFailed(true); } })
        .finally(() => { if (!cancelled) setSearching(false); });
    }, SEARCH_PAUSE_MILLISECONDS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [words, ready]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => { if (!boxRef.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);

  return (
    <div className="global-search" role="search" ref={boxRef}>
      <Search className="global-search-icon" size={17} aria-hidden="true" />
      <input
        type="search"
        value={text}
        maxLength={SEARCH_MAX_LENGTH}
        placeholder="Search policies, actions, residents…"
        aria-label="Search GrowthPlug Care"
        aria-controls={panelId}
        aria-expanded={open && ready}
        autoComplete="off"
        onChange={(event) => { setText(event.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
      />
      {open && ready ? (
        <div className="global-search-panel" id={panelId} aria-live="polite">
          {searching && !results ? <p className="muted small-text" style={{ margin: '.5rem' }}>Searching…</p> : null}
          {failed ? <p className="muted small-text" style={{ margin: '.5rem' }}>The search could not run just now. Try again shortly.</p> : null}
          {results && !searching && !results.groups.length ? <p className="muted small-text" style={{ margin: '.5rem' }}>Nothing found for “{results.query}”.</p> : null}
          {results?.groups.map((entry) => (
            <section key={entry.group} aria-label={SEARCH_GROUP_LABELS[entry.group]}>
              <h3>{SEARCH_GROUP_LABELS[entry.group]}</h3>
              <ul className="plain-list">
                {entry.hits.map((hit) => (
                  <li key={hit.id}>
                    <Link href={hit.href} onClick={() => setOpen(false)}>
                      <span className="cell-title">{hit.title}</span>
                      {hit.subtitle ? <span className="cell-sub">{hit.subtitle}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}
