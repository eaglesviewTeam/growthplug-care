'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProductGuideBlock, ProductGuideImageView, ProductGuideMedia } from '@growthplug-care/shared-types';
import type { ProductGuideViewerProps } from '../interfaces/ui.interface';
import { applyGuideEdits, guideAnchor, guideSectionKey, parseGuideAnchor, searchGuides, splitBold } from '../lib/product-guide.helpers';
import { ProductGuideImages } from './ProductGuideImages';
import { ProductGuideSampleImage } from './ProductGuideSampleImage';
import { ProductGuideSectionEditor } from './ProductGuideSectionEditor';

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
const NO_MEDIA: ProductGuideMedia = { images: [], sections: [] };

export function ProductGuideViewer({ guides: builtInGuides, title = 'Product Guide', media: initialMedia = NO_MEDIA, loadImage, editor }: ProductGuideViewerProps) {
  const [media, setMedia] = useState(initialMedia);
  const [editing, setEditing] = useState(false);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  useEffect(() => setMedia(initialMedia), [initialMedia]);
  useEffect(() => { if (!editor) { setEditing(false); setEditingSection(null); } }, [editor]);
  // Edited wording replaces the built-in text everywhere: contents, search and the section itself.
  const guides = useMemo(() => applyGuideEdits(builtInGuides, media.sections), [builtInGuides, media.sections]);
  const [guideKey, setGuideKey] = useState(guides[0]?.key ?? '');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [active, setActive] = useState('');
  const pendingScroll = useRef<string | null>(null);
  const documentRef = useRef<HTMLElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const jumpedAt = useRef(0);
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
    jumpedAt.current = Date.now();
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
      jumpedAt.current = Date.now();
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

  // As the reader scrolls, the contents list follows: the section at the top of the page is highlighted.
  useEffect(() => {
    const scroller = documentRef.current;
    if (!scroller || !guide) return;
    const follow = () => {
      if (Date.now() - jumpedAt.current < 300) return;
      const top = scroller.getBoundingClientRect().top + 24;
      const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
      const found = Array.from(scroller.querySelectorAll<HTMLElement>('section.pg-section'));
      let current = found[0];
      for (const section of found) { if (section.getBoundingClientRect().top <= top) current = section; }
      if (atEnd && found.length) current = found[found.length - 1];
      const prefix = guideAnchor(guide.key, '');
      const id = current?.id.startsWith(prefix) ? current.id.slice(prefix.length) : '';
      if (id) setActive((previous) => (previous === id ? previous : id));
    };
    scroller.addEventListener('scroll', follow, { passive: true });
    return () => scroller.removeEventListener('scroll', follow);
  }, [guide]);

  useEffect(() => {
    navRef.current?.querySelector<HTMLElement>('.pg-item[aria-current="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);

  useEffect(() => {
    if (!searchOpen) return;
    const close = (event: MouseEvent) => { if (!(event.target as HTMLElement).closest('.pg-search')) setSearchOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [searchOpen]);

  if (!guide) return <p className="muted">No guides are available for your account.</p>;
  const sections = guide.groups.flatMap((group) => group.sections);
  const sectionImages = (sectionId: string) => media.images.filter((image) => image.guideKey === guide.key && image.sectionId === sectionId).sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <div className={`pg${navOpen ? ' pg-open' : ''}`}>
      <div className="pg-bar">
        <button type="button" className="btn pg-menu" aria-expanded={navOpen} onClick={() => setNavOpen((current) => !current)}>Contents</button>
        <div className="pg-heading"><strong>{title}</strong><small>{guide.name}</small></div>
        {editor ? <button type="button" className={`btn${editing ? ' primary' : ''}`} style={{ minHeight: 44 }} aria-pressed={editing} onClick={() => { setEditing((current) => !current); setEditingSection(null); }}>{editing ? 'Done editing' : 'Edit'}</button> : null}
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
        <nav className="pg-nav" aria-label="Guide contents" ref={navRef}>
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
        <article className="pg-doc" ref={documentRef}>
          <h1>{guide.name}</h1>
          <p className="pg-audience">{guide.audience}</p>
          {editing ? <p className="pg-edit-banner" role="status">Editing. Changes are saved for everyone as soon as you save a section or a screenshot.</p> : null}
          {sections.map((section) => {
            const key = guideSectionKey(guide.key, section.id);
            const edited = media.sections.some((edit) => guideSectionKey(edit.guideKey, edit.sectionId) === key);
            return (
              <section key={section.id} id={guideAnchor(guide.key, section.id)} className="pg-section">
                {editing && editingSection === key && editor ? (
                  <ProductGuideSectionEditor
                    title={section.title}
                    summary={section.summary}
                    blocks={section.blocks}
                    edited={edited}
                    onCancel={() => setEditingSection(null)}
                    onSave={async (text) => {
                      const saved = await editor.saveSection(guide.key, section.id, text);
                      setMedia((current) => ({ ...current, sections: [...current.sections.filter((edit) => guideSectionKey(edit.guideKey, edit.sectionId) !== key), saved] }));
                      setEditingSection(null);
                    }}
                    onReset={async () => {
                      await editor.resetSection(guide.key, section.id);
                      setMedia((current) => ({ ...current, sections: current.sections.filter((edit) => guideSectionKey(edit.guideKey, edit.sectionId) !== key) }));
                      setEditingSection(null);
                    }}
                  />
                ) : (
                  <>
                    <div className="row between"><h2>{section.title}</h2>{editing && editor ? <button type="button" className="btn small" onClick={() => setEditingSection(key)}>Edit text{edited ? ' (edited)' : ''}</button> : null}</div>
                    <p className="pg-summary">{section.summary}</p>
                    {section.blocks.map((block, index) => <Block key={index} block={block} />)}
                  </>
                )}
                {sectionImages(section.id).length ? null : <div className="pg-shots"><ProductGuideSampleImage section={section} /></div>}
                <ProductGuideImages
                  guideKey={guide.key}
                  sectionId={section.id}
                  images={sectionImages(section.id)}
                  loadImage={loadImage}
                  editor={editor}
                  editing={editing}
                  onAdded={(image: ProductGuideImageView) => setMedia((current) => ({ ...current, images: [...current.images, image] }))}
                  onChanged={(image: ProductGuideImageView) => setMedia((current) => ({ ...current, images: current.images.map((existing) => (existing.id === image.id ? image : existing)) }))}
                  onRemoved={(id: string) => setMedia((current) => ({ ...current, images: current.images.filter((image) => image.id !== id) }))}
                />
              </section>
            );
          })}
        </article>
      </div>
    </div>
  );
}
