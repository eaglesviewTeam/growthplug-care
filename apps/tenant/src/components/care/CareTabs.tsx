'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { usePermission } from '../../lib/usePermission';

/** Moves between the oversight view and the care plan list. */
export function CareTabs() {
  const path = usePathname() ?? '';
  const canView = usePermission('clinical:view');
  if (!canView) return null;
  const onPlans = path.startsWith('/care/plans');
  return (
    <nav className="tabs" aria-label="Care and clinical">
      <Link href="/care/" className={!onPlans ? 'on' : undefined} aria-current={!onPlans ? 'page' : undefined}>Oversight</Link>
      <Link href="/care/plans/" className={onPlans ? 'on' : undefined} aria-current={onPlans ? 'page' : undefined}>Care plans</Link>
    </nav>
  );
}
