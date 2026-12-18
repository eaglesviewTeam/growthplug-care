'use client';

import Link from 'next/link';
import { Fragment } from 'react';
import type { SectionMenuEntry } from '../interfaces/navigation.interface';
import { openMenuEntry } from '../lib/navigation';

/** A section's grouped menu inside the sidebar: one line per page, each with an icon. */
export function SidebarSectionMenu({ entries, pathname, onNavigate }: { entries: SectionMenuEntry[]; pathname: string; onNavigate: () => void }) {
  const openEntry = openMenuEntry(entries, pathname);
  return (
    <div className="nav-children">
      {entries.map((entry, index) => {
        const Icon = entry.icon;
        const open = entry === openEntry;
        const heading = entry.group && entry.group !== entries[index - 1]?.group ? entry.group : null;
        return (
          <Fragment key={entry.label}>
            {heading ? <div className="nav-group-title">{entry.groupIcon ? <entry.groupIcon size={14} /> : null}<span>{heading}</span></div> : null}
          <Link href={(entry.href as string) + '/'} className={open ? 'on' : undefined} aria-current={open ? 'page' : undefined} onClick={onNavigate}>
            {Icon ? <Icon size={16} /> : null}<span className="nav-label">{entry.label}</span>
          </Link>
          </Fragment>
        );
      })}
    </div>
  );
}
