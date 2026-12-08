'use client';

import { useEffect, useState } from 'react';
import { ModalDialog, TextField, toast } from '@growthplug-care/shared-ui';
import type { AddCategoryDialogProps } from '../interfaces/add-category.interface';
import { messageOf } from '../lib/validation';

const MINIMUM_NAME_LENGTH = 2;

/** A popup for adding a category by name, used wherever a list of categories is kept. */
export function AddCategoryDialog({ open, onClose, onSave, title = 'Add a category', fieldLabel = 'Category name', placeholder, maxLength = 80 }: AddCategoryDialogProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Every opening starts with an empty box.
  useEffect(() => {
    if (open) { setName(''); setError(''); }
  }, [open]);

  async function save() {
    if (name.trim().length < MINIMUM_NAME_LENGTH) { setError(`Type a name of at least ${MINIMUM_NAME_LENGTH} characters.`); return; }
    setBusy(true);
    try {
      await onSave(name.trim());
      onClose();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      title={title}
      onClose={() => { if (!busy) onClose(); }}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Adding…' : 'Add'}</button>
        </>
      }
    >
      <div onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void save(); } }}>
        <TextField label={fieldLabel} value={name} onChange={(value) => { setName(value); setError(''); }} error={error} maxLength={maxLength} placeholder={placeholder} required />
      </div>
    </ModalDialog>
  );
}
