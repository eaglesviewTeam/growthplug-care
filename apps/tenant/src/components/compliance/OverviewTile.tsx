import Link from 'next/link';
import type { OverviewTileProps } from '../../interfaces/compliance.interface';

/** A Compliance overview tile. The whole tile opens the list its number comes from. */
export function OverviewTile({ title, value, caption, href, stats }: OverviewTileProps) {
  return (
    <Link href={href} className="overview-tile">
      <strong>{title}</strong>
      <span className="big">{value}</span>
      <span className="caption">{caption}</span>
      {stats.map((stat) => <span key={stat.label} className="stat"><span>{stat.label}</span><span>{stat.value}</span></span>)}
    </Link>
  );
}
