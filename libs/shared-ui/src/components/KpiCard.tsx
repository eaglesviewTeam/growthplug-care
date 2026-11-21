import Link from 'next/link';
import type { KpiCardProps } from '../interfaces/ui.interface';

/** A headline number. When it has a link it opens the records the number is made from. */
export function KpiCard({ label, value, detail, tone, href, onClick }: KpiCardProps) {
  const body = (
    <>
      <div className="label">{label}</div>
      <div className={`value ${tone ? `tone-${tone}` : ''}`}>{value}</div>
      {detail ? <div className="detail">{detail}</div> : null}
    </>
  );
  if (href) return <Link href={href} className="kpi">{body}</Link>;
  if (onClick) return <button type="button" className="kpi" onClick={onClick}>{body}</button>;
  return <div className="kpi" style={{ cursor: 'default' }}>{body}</div>;
}
