'use client';

import { useEffect, useState } from 'react';
import { PERSON_PHOTO_CHANGED, personPhoto } from '../lib/personPhotoCache';

const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

/** A member of staff's photo, or their initials when they have none. `version` changes after an upload so the new photo shows. */
export function PersonAvatar({ userId, name, size = 32, version = 0 }: { userId: string | null | undefined; name: string; size?: number; version?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [changes, setChanges] = useState(0);
  useEffect(() => {
    const onChange = (event: Event) => { if ((event as CustomEvent<string>).detail === userId) setChanges((value) => value + 1); };
    window.addEventListener(PERSON_PHOTO_CHANGED, onChange);
    return () => window.removeEventListener(PERSON_PHOTO_CHANGED, onChange);
  }, [userId]);
  useEffect(() => {
    let active = true;
    setUrl(null);
    if (userId) personPhoto(userId).then((found) => { if (active) setUrl(found); });
    return () => { active = false; };
  }, [userId, version, changes]);
  const style = { width: size, height: size, fontSize: size / 2.6 };
  return url
    ? <img src={url} alt="" className="person-avatar" style={{ ...style, objectFit: 'cover' }} />
    : <span className="person-avatar" style={style} aria-hidden="true">{initialsOf(name)}</span>;
}
