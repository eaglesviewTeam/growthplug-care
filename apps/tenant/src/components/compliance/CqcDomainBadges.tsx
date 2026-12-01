import type { CqcDomain } from '@growthplug-care/shared-types';
import { StatusBadge } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_LABELS } from '../../constants/cqc';

/** The CQC domains a requirement supports. General requirements have none, so they show a dash. */
export function CqcDomainBadges({ domains }: { domains: CqcDomain[] }) {
  if (!domains.length) return <span className="muted" aria-label="Not linked to CQC">—</span>;
  return <span className="row" style={{ gap: '.3rem' }}>{domains.map((domain) => <StatusBadge key={domain} tone="b">{CQC_DOMAIN_LABELS[domain]}</StatusBadge>)}</span>;
}
