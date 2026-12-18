/** The rim colours for a medal: the score decides the metal, so the badge says how well the policy was understood. */
const RIMS = {
  bronze: { dark: '#7a4a22', mid: '#b97a45', light: '#e6b98f', name: 'Bronze' },
  silver: { dark: '#6b7684', mid: '#a9b4c2', light: '#e8edf3', name: 'Silver' },
  gold: { dark: '#8a6508', mid: '#d4a72c', light: '#f6dc8a', name: 'Gold' },
} as const;

export type PolicyBadgeMetal = keyof typeof RIMS;

/** Bronze for a pass, silver from 90%, gold for a perfect score. */
export function metalForScore(percent: number): PolicyBadgeMetal {
  return percent >= 100 ? 'gold' : percent >= 90 ? 'silver' : 'bronze';
}

/** A hexagon medal with a tick-in-a-page symbol (policies) or a graduation cap (training). The metal is also written out in the label, never colour alone. */
export function PolicyBadge({ percent, size = 56, title, kind = 'policy', unscored }: { percent: number; size?: number; title: string; kind?: 'policy' | 'training'; /** True when there is no score to show, so the label says completed instead of a percentage. */ unscored?: boolean }) {
  const metal = RIMS[metalForScore(percent)];
  return (
    <svg role="img" aria-label={`${metal.name} badge: ${title}${unscored ? ', completed' : `, ${percent}%`}`} viewBox="0 0 64 64" width={size} height={size} style={{ flexShrink: 0 }} strokeLinejoin="round" strokeLinecap="round">
      <polygon points="32,4 56.25,18 56.25,46 32,60 7.75,46 7.75,18" fill={metal.dark} stroke={metal.dark} strokeWidth={4} />
      <polygon points="32,9.5 51.5,20.75 51.5,43.25 32,54.5 12.5,43.25 12.5,20.75" fill={metal.light} stroke={metal.mid} strokeWidth={3} />
      <polygon points="32,12.5 48.9,22.25 48.9,41.75 32,51.5 15.1,41.75 15.1,22.25" fill="#1d4f91" />
      <g transform="translate(20.4 19) scale(0.95)" fill="none" stroke="#ffffff" strokeWidth={2.1}>
        {kind === 'training'
          ? <path d="M22 10 12 5 2 10l10 5 10-5zM6 12v5c3 3 9 3 12 0v-5M22 10v6" />
          : <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4" />}
      </g>
    </svg>
  );
}
