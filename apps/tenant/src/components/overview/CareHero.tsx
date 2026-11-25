import type { ReactNode } from 'react';
import { HeartPulse, ShieldCheck } from 'lucide-react';
import styles from './CareHero.module.css';

type CareHeroProps = {
  title: string;
  subtitle: string;
  actions?: ReactNode;
  variant?: 'overview' | 'landing';
};

export function CareHero({ title, subtitle, actions, variant = 'overview' }: CareHeroProps) {
  const className = [styles.hero, variant === 'landing' ? styles.landingHero : ''].filter(Boolean).join(' ');

  return (
    <section className={className} aria-labelledby="care-hero-title">
      <div className={styles.copy}>
        {variant === 'landing' ? <p className={styles.kicker}>GrowthPlug Care · Care, connected</p> : null}
        <h1 className={styles.heading} id="care-hero-title">{title}</h1>
        <p className={styles.subtitle}>{subtitle}</p>
        <div className={styles.actionRow}>
          {actions ? <div className={styles.actions}>{actions}</div> : null}
          <div className={styles.signals}>
            {variant === 'landing' ? <span><ShieldCheck aria-hidden="true" /> Care in view</span> : null}
            <span><HeartPulse aria-hidden="true" /> Clear follow-through</span>
          </div>
        </div>
      </div>
      <div className={styles.art}>
        <svg
          className={styles.scene}
          viewBox="0 0 420 260"
          role="img"
          aria-labelledby="care-scene-title care-scene-description"
          focusable="false"
        >
          <title id="care-scene-title">Caregiver supporting an older resident</title>
          <desc id="care-scene-description">
            A calm care-home scene with a caregiver and an older resident, with a
            gentle wellbeing signal above them.
          </desc>
          <rect className={styles.room} x="5" y="5" width="410" height="250" rx="24" />
          <circle className={styles.sun} cx="332" cy="82" r="47" />
          <rect className={styles.window} x="267" y="26" width="118" height="128" rx="16" />
          <path className={styles.windowLine} d="M326 27v126M268 91h117" />
          <path className={styles.floor} d="M5 196c87-17 179-8 257 0 62 7 108 1 153-13v72H5v-59Z" />
          <ellipse className={styles.shadow} cx="219" cy="221" rx="135" ry="13" />

          <path className={styles.plantStem} d="M54 204v-48m13 48v-63m13 63v-43" />
          <path className={styles.plantLeaf} d="M54 173c-20-1-28-12-27-25 15 0 25 7 27 25Zm4-17c2-18 12-26 25-27 0 14-7 24-25 27Zm8 29c-17-1-23-9-23-21 13 0 21 6 23 21Z" />
          <path className={styles.plantPot} d="M42 204h47l-5 24H47l-5-24Z" />

          <path className={styles.chair} d="M224 139c0-17 13-30 30-30h68c17 0 30 13 30 30v57H224v-57Z" />
          <path className={styles.chairSeat} d="M235 181h107v40H235v-40Z" />
          <path className={styles.chairLeg} d="M249 218v14m79-14v14" />

          <path className={styles.residentBody} d="M250 139c12-12 25-17 41-17s31 7 42 18l11 50h-106l12-51Z" />
          <path className={styles.residentArm} d="m253 151-25 22 15 9 29-20m52-12 20 21-13 9-24-19" />
          <ellipse className={styles.skin} cx="291" cy="103" rx="25" ry="29" />
          <path className={styles.silverHair} d="M266 103c-3-21 8-36 25-37 19-1 30 12 27 30-9-2-16-8-20-15-7 11-18 18-32 21v1Z" />
          <path className={styles.face} d="M279 105h1m22 0h1m-15 12c3 3 7 3 10 0" />

          <path className={styles.caregiverBody} d="M116 130c9-20 26-30 48-30 23 0 41 11 50 31l-7 73h-89l-2-74Z" />
          <path className={styles.caregiverArm} d="m133 141-18 31m76-31 25 25" />
          <ellipse className={styles.skin} cx="164" cy="82" rx="24" ry="28" />
          <path className={styles.hair} d="M140 83c-2-21 8-36 25-37 17-1 27 12 24 31-10-2-18-8-23-16-5 10-14 17-26 21v1Z" />
          <path className={styles.face} d="M154 84h1m20 0h1m-13 11c3 3 6 3 9 0" />
          <path className={styles.hand} d="M217 166c4-4 9-4 13-1l12 9-7 8-15-4c-5-2-7-7-3-12Z" />
          <path className={styles.handLine} d="m228 174 11 4" />
          <path className={styles.collar} d="m151 104 13 16 13-16" />

          <g className={styles.healthCard}>
            <rect className={styles.cardSurface} x="247" y="15" width="149" height="67" rx="14" />
            <circle className={styles.heartCircle} cx="270" cy="39" r="13" />
            <path className={styles.heart} d="M270 48s-8-4.6-8-10a4.5 4.5 0 0 1 8-2.4 4.5 4.5 0 0 1 8 2.4c0 5.4-8 10-8 10Z" />
            <text className={styles.cardLabel} x="291" y="34">WELLBEING</text>
            <text className={styles.cardTitle} x="291" y="49">Care in view</text>
            <path className={styles.waveBase} d="M259 67h22l7-7 8 12 8-10 6 5h62" />
            <path className={styles.wave} d="M259 67h22l7-7 8 12 8-10 6 5h62" />
          </g>
        </svg>
      </div>
    </section>
  );
}
