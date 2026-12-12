'use client';

import { useRef, useState } from 'react';
import { toast } from '@growthplug-care/shared-ui';
import { forgetPersonPhoto } from '../lib/personPhotoCache';
import { services } from '../lib/api';
import { messageOf } from '../lib/validation';
import { PersonAvatar } from './PersonAvatar';

const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

/** A person's photo with buttons to change or remove it. Show it to the person themselves and to anyone who can edit users. */
export function PersonPhotoControls({ userId, name, size = 72, canEdit }: { userId: string; name: string; size?: number; canEdit: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  async function change(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      forgetPersonPhoto(userId);
      setVersion((value) => value + 1);
      toast(done);
    } catch (failure) {
      toast(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  function picked(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    void change(() => services.users.saveAvatar(userId, form), 'Photo saved.');
    if (input.current) input.current.value = '';
  }

  return (
    <div className="row" style={{ alignItems: 'center' }}>
      <PersonAvatar userId={userId} name={name} size={size} version={version} />
      {canEdit ? (
        <div className="row">
          <input ref={input} type="file" accept={PHOTO_TYPES} hidden onChange={(event) => picked(event.target.files?.[0])} />
          <button type="button" className="btn small" disabled={busy} onClick={() => input.current?.click()}>Change photo</button>
          <button type="button" className="btn small" disabled={busy} onClick={() => void change(() => services.users.removeAvatar(userId), 'Photo removed.')}>Remove</button>
        </div>
      ) : null}
    </div>
  );
}
