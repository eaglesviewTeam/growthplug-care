'use client';

import { useEffect, useState } from 'react';
import type { ResidentAvatarProps } from '../../interfaces/evidence-capture.interface';
import { services } from '../../lib/api';

const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

/** A resident's photo, fetched with the user's sign-in because files are private, or their initials when there is none. */
export function ResidentAvatar({ name, photoEvidenceId, size = 72 }: ResidentAvatarProps) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!photoEvidenceId) return;
    let objectUrl = '';
    let active = true;
    services.evidence.download(photoEvidenceId).then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => undefined);
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoEvidenceId]);

  const style = { width: size, height: size, fontSize: size / 3 };
  return url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={url} alt={`Photo of ${name}`} className="resident-card-photo" style={{ ...style, objectFit: 'cover' }} />
    : <span className="resident-card-photo" style={style} aria-hidden="true">{initialsOf(name)}</span>;
}
