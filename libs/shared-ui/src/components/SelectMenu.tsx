'use client';

import { Children, Fragment, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { SelectMenuProps, SelectOption, SelectProps } from '../interfaces/ui.interface';

const GAP_PX = 4;
const LIST_MAX_PX = 280;
const LIST_MIN_PX = 140;

const textOf = (node: ReactNode) => Children.toArray(node).map(String).join('');

/** Reads `<option>` children (including inside fragments and mapped lists) into options. */
function optionsFrom(children: ReactNode): SelectOption[] {
  const found: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const props = child.props as { value?: string | number; children?: ReactNode };
    if (child.type === 'option') found.push({ value: String(props.value ?? textOf(props.children)), label: textOf(props.children) });
    else if (child.type === Fragment || props.children) found.push(...optionsFrom(props.children));
  });
  return found;
}

/**
 * The app's drop-down. It looks the same in every browser, follows the light and dark themes, and always opens
 * downward beneath its field. The list is drawn outside the page flow, so a card or popup cannot clip it.
 */
export function SelectMenu({ value, onChange, options, id, placeholder, disabled, className, style, ...aria }: SelectMenuProps) {
  const autoId = useId();
  const triggerId = id ?? autoId;
  const listId = `${triggerId}-list`;
  const items = useMemo<SelectOption[]>(() => (placeholder !== undefined ? [{ value: '', label: placeholder }, ...options] : options), [placeholder, options]);
  const selectedIndex = items.findIndex((item) => item.value === value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const measure = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    // Always below the field; if the screen is short, the list scrolls rather than flipping upward.
    const room = window.innerHeight - rect.bottom - GAP_PX - 12;
    setPlace({ top: rect.bottom + GAP_PX, left: rect.left, width: rect.width, maxHeight: Math.max(LIST_MIN_PX, Math.min(LIST_MAX_PX, room)) });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, measure]);

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !listRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  useEffect(() => {
    if (open) (listRef.current?.children[active] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, place]);

  const show = () => {
    if (disabled) return;
    setActive(Math.max(selectedIndex, 0));
    setOpen(true);
  };
  const choose = (index: number) => {
    const item = items[index];
    if (item) onChange(item.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const last = items.length - 1;
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation(); // closes the list, not the popup it sits in
      setOpen(false);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) show();
      else setActive((current) => Math.min(last, Math.max(0, current + (event.key === 'ArrowDown' ? 1 : -1))));
    } else if (event.key === 'Home' || event.key === 'End') {
      if (open) { event.preventDefault(); setActive(event.key === 'Home' ? 0 : last); }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) choose(active); else show();
    } else if (event.key === 'Tab') {
      setOpen(false);
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      // Typing a letter jumps to the next choice that starts with it.
      const from = open ? active + 1 : selectedIndex + 1;
      const hit = [...items.slice(from), ...items.slice(0, from)].find((item) => item.label.toLowerCase().startsWith(event.key.toLowerCase()));
      if (hit) {
        const index = items.indexOf(hit);
        if (open) setActive(index); else onChange(hit.value);
      }
    }
  }

  const selected = items[selectedIndex];
  const showingPlaceholder = !selected || (placeholder !== undefined && selected.value === '');
  return (
    <div className={'select-menu' + (className ? ' ' + className : '')} style={style}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        className="select-trigger"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={aria['aria-label']}
        aria-describedby={aria['aria-describedby']}
        aria-invalid={aria['aria-invalid']}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
      >
        <span className={'select-value' + (showingPlaceholder ? ' placeholder' : '')}>{selected?.label ?? placeholder ?? ''}</span>
        <svg className="select-chevron" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && place
        ? createPortal(
            <ul ref={listRef} id={listId} role="listbox" className="select-list" style={{ top: place.top, left: place.left, minWidth: place.width, maxHeight: place.maxHeight }} aria-label={aria['aria-label']}>
              {items.map((item, index) => (
                <li
                  key={`${item.value}-${index}`}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === selectedIndex}
                  className={'select-option' + (index === active ? ' active' : '') + (index === selectedIndex ? ' selected' : '') + (placeholder !== undefined && index === 0 ? ' placeholder' : '')}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(index)}
                >
                  <span>{item.label}</span>
                  {index === selectedIndex ? <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
                </li>
              ))}
            </ul>,
            document.body,
          )
        : null}
    </div>
  );
}

/** Drop-in for `<select>`: keeps `<option>` children and `onChange={(event) => … event.target.value …}` working. */
export function Select({ value, onChange, children, ...rest }: SelectProps) {
  const options = useMemo(() => optionsFrom(children), [children]);
  return <SelectMenu {...rest} value={value} options={options} onChange={(next) => onChange?.({ target: { value: next } })} />;
}
