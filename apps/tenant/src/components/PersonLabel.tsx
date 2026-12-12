import { PersonAvatar } from './PersonAvatar';

/** A small photo beside a name, for "recorded by" and "written by" lines. */
export function PersonLabel({ userId, name, size = 22 }: { userId: string | null | undefined; name: string; size?: number }) {
  return <span className="person-cell" style={{ display: 'inline-flex' }}><PersonAvatar userId={userId} name={name} size={size} />{name}</span>;
}
