'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProductGuideBlock } from '@growthplug-care/shared-types';
import type { ProductGuideViewerProps } from '../interfaces/ui.interface';
import { guideAnchor, parseGuideAnchor, searchGuides, splitBold } from '../lib/product-guide.helpers';

function Inline({ text }: { text: string }) {
  return <>{splitBold(text).map((part, index) => (part.bold ? <strong key={index}>{part.text}</strong> : <span key={index}>{part.text}</span>))}</>;
}

const CALLOUT_LABELS = { note: 'Note', tip: 'Tip', warning: 'Be careful' } as const;

function Block({ block }: { block: ProductGuideBlock }) {
  switch (block.type) {
    case 'paragraph':
      return <p><Inline text={block.text} /></p>;
    case 'steps':
      return <ol className="pg-steps">{block.items.map((item, index) => <li key={index}><Inline text={item} /></li>)}</ol>;
    case 'list':
      return <ul className="pg-list">{block.items.map((item, index) => <li key={index}><Inline text={item} /></li>)}</ul>;
    case 'callout':
      return <div className={`pg-callout pg-${block.kind}`} role="note"><strong>{CALLOUT_LABELS[block.kind]}</strong><span><Inline text={block.text} /></span></div>;
    case 'table':
      return (
        <div className="pg-table">
          <table>
            <thead><tr>{block.headings.map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
            <tbody>{block.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}><Inline text={cell} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      );
  }
}

/**
 * The Product Guide: step-by-step help written for one kind of person, with a contents list, search and
 * addresses that open a section directly. It reads the guides it is given, so each app decides who sees what.
 */
export function ProductGuideViewer({ guides, title = 'Product Guide' }: ProductGuideViewerProps) {
  const [guideKey, setGuideKey] = useState(guides[0]?.key ?? '');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [active, setActive] = useState('');
  const pendingScroll = useRef<string | null>(null);
  const guidesRef = useRef(guides);
  guidesRef.current = guides;

  const guide = guides.find((candidate) => candidate.key === guideKey) ?? guides[0];
  const hits = useMemo(() => searchGuides(guides, query), [guides, query]);

  const open = useCallback((key: string, sectionId?: string) => {
    const target = guidesRef.current.find((candidate) => candidate.key === key);
    const id = sectionId ?? target?.groups[0]?.sections[0]?.id;
    setGuideKey(key);
    setNavOpen(false);
    setSearchOpen(false);
    pendingScroll.current = id ?? null;
    if (id) {
      try { window.history.replaceState(null, '', `#${guideAnchor(key, id)}`); } catch { /* an embedded frame may forbid it */ }
    }
    setActive(id ?? '');
  }, []);

  useEffect(() => {
    const apply = () => {
      const anchor = parseGuideAnchor(window.location.hash, guidesRef.current);
      if (!anchor) return;
      setGuideKey(anchor.guideKey);
      pendingScroll.current = anchor.sectionId;
      setActive(anchor.sectionId);
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, []);

  useEffect(() => {
    const id = pendingScroll.current;
    if (!id || !guide) return;
    pendingScroll.current = null;
    document.getElementById(guideAnchor(guide.key, id))?.scrollIntoView?.({ block: 'start' });
  }, [active, guide]);

  useEffect(() => {
    if (!searchOpen) return;
    const close = (event: MouseEvent) => { if (!(event.target as HTMLElement).closest('.pg-search')) setSearchOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [searchOpen]);

  if (!guide) return <p className="muted">No guides are available for your account.</p>;
  const sections = guide.groups.flatMap((group) => group.sections);
  return (
    <div className={`pg${navOpen ? ' pg-open' : ''}`}>
      <div className="pg-bar">
        <button type="button" className="btn pg-menu" aria-expanded={navOpen} onClick={() => setNavOpen((current) => !current)}>Contents</button>
        <div className="pg-heading"><strong>{title}</strong><small>{guide.name}</small></div>
        <div className="pg-search">
          <input type="search" value={query} placeholder="Search the guide" aria-label="Search the guide" autoComplete="off" onChange={(event) => { setQuery(event.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} />
          {searchOpen && query.trim().length >= 2 ? (
            <div className="pg-results" role="listbox" aria-label="Search results">
              {!hits.length ? <p className="muted small-text">Nothing matches that. Try one word, such as "handover".</p> : null}
              {hits.map((hit) => (
                <button type="button" key={`${hit.guideKey}/${hit.section.id}`} onClick={() => { setQuery(''); open(hit.guideKey, hit.section.id); }}>
                  {hit.section.title}<small>{hit.guideName}</small>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <div className="pg-body">
        <nav className="pg-nav" aria-label="Guide contents">
          {guides.length > 1 ? (
            <div className="pg-switch" role="tablist" aria-label="Guides">
              {guides.map((candidate) => (
                <button type="button" role="tab" key={candidate.key} aria-selected={candidate.key === guide.key} onClick={() => open(candidate.key)}>{candidate.name}</button>
              ))}
            </div>
          ) : null}
          {guide.groups.map((group) => (
            <div key={group.title}>
              <h4>{group.title}</h4>
              {group.sections.map((section) => (
                <button type="button" key={section.id} className="pg-item" aria-current={active === section.id ? 'true' : undefined} onClick={() => open(guide.key, section.id)}>{section.title}</button>
              ))}
            </div>
          ))}
        </nav>
        <article className="pg-doc">
          <h1>{guide.name}</h1>
          <p className="pg-audience">{guide.audience}</p>
          {sections.map((section) => (
            <section key={section.id} id={guideAnchor(guide.key, section.id)} className="pg-section">
              <h2>{section.title}</h2>
              <p className="pg-summary">{section.summary}</p>
              {section.blocks.map((block, index) => <Block key={index} block={block} />)}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
