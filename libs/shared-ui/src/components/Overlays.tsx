'use client';

import { useEffect, useRef } from 'react';
import type { ConfirmDialogProps, ModalDialogProps, SideSliderProps } from '../interfaces/ui.interface';

/**
 * Closes on Escape and returns focus to where it came from. `onClose` is read through a ref: callers pass a new arrow
 * on every render, and re-running the effect on each keystroke used to send focus back to the opening button.
 */
function useDismiss(open: boolean, onClose: () => void) {
  const previous = useRef<Element | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    previous.current = document.activeElement;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    const lock = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = lock;
      (previous.current as HTMLElement | null)?.focus?.();
    };
  }, [open]);
}

export function SideSlider({ title, open, onClose, children, footer }: SideSliderProps) {
  useDismiss(open, onClose);
  if (!open) return null;
  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="panel" role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button type="button" className="btn ghost icon" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="body">{children}</div>
        {footer ? <footer>{footer}</footer> : null}
      </section>
    </div>
  );
}

/** A centred popup for a short form. Closes on Escape, on a click outside, or on the close button. */
export function ModalDialog({ open, title, onClose, children, footer, wide }: ModalDialogProps) {
  useDismiss(open, onClose);
  if (!open) return null;
  return (
    <div className={'overlay center' + (wide ? ' wide' : '')} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={'dialog form-dialog' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <header className="form-dialog-head">
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button type="button" className="btn ghost icon" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="form-dialog-body">{children}</div>
        {footer ? <footer className="form-dialog-foot">{footer}</footer> : null}
      </section>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, busy, onConfirm, onCancel }: ConfirmDialogProps) {
  useDismiss(open, onCancel);
  if (!open) return null;
  return (
    <div className="overlay center" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        <p className="muted">{message}</p>
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: '1rem' }}>
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className={`btn ${danger ? 'danger' : 'primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
