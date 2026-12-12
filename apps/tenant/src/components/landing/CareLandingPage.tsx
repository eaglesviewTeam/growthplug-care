import Link from 'next/link';
import { ArrowRight, Menu } from 'lucide-react';
import { BrandLogo, BRAND_TAGLINE, ThemeButton } from '@growthplug-care/shared-ui';
import { LANDING_DEMO_URL } from '../../constants/landing';
import { LandingHero } from './LandingHero';
import { LandingPlatform } from './LandingPlatform';
import { LandingRhythm } from './LandingRhythm';
import { LandingTrust } from './LandingTrust';
import styles from './CareLandingPage.module.css';

const NAV = [
  { href: '#platform', label: 'Platform' },
  { href: '#who', label: "Who it's for" },
  { href: '#how', label: 'How it works' },
  { href: '#security', label: 'Security' },
  { href: '#faq', label: 'FAQ' },
];

/** The public home page: a photo-led story of what the platform does, ending at sign-in. */
export function CareLandingPage() {
  return (
    <div className={styles.site}>
      <a className={styles.skipLink} href="#main">Skip to content</a>

      <header className={styles.header}>
        <div className={`${styles.shell} ${styles.headerRow}`}>
          <Link href="/" className={styles.brand} aria-label="GrowthPlug Care home"><BrandLogo width={190} /></Link>
          <nav className={styles.desktopNav} aria-label="Main navigation">{NAV.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}</nav>
          <div className={styles.headerActions}>
            <Link href="/login/" className={LANDING_DEMO_URL ? styles.signInLink : styles.navButton}>Sign in{LANDING_DEMO_URL ? null : <ArrowRight aria-hidden="true" />}</Link>
            {LANDING_DEMO_URL ? <a href={LANDING_DEMO_URL} className={styles.navButton}>Book a demo</a> : null}
            <ThemeButton />
            <details className={styles.mobileNav}>
              <summary aria-label="Open navigation"><Menu aria-hidden="true" /></summary>
              <nav aria-label="Mobile navigation">
                {NAV.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
                <Link href="/login/">Sign in</Link>
              </nav>
            </details>
          </div>
        </div>
      </header>

      <main id="main">
        <LandingHero />
        <LandingPlatform />
        <LandingRhythm />
        <LandingTrust />
      </main>

      <footer className={styles.footer}>
        <div className={`${styles.shell} ${styles.footerGrid}`}>
          <div>
            <Link href="/" aria-label="GrowthPlug Care home"><BrandLogo width={170} tone="white" /></Link>
            <p>{BRAND_TAGLINE}.</p>
            <p>Compliance and governance for care groups, with the people who give care at the centre.</p>
          </div>
          <nav className={styles.footerColumn} aria-label="Platform">
            <h3>Platform</h3>
            <a href="#platform">What it does</a>
            <a href="#how">How it works</a>
            <a href="#care">Care first</a>
          </nav>
          <nav className={styles.footerColumn} aria-label="Account">
            <h3>Your account</h3>
            <Link href="/login/">Sign in</Link>
            <Link href="/forgot-password/">Forgot your password?</Link>
          </nav>
        </div>
        <div className={`${styles.shell} ${styles.footerBase}`}>
          <span>© {new Date().getFullYear()} GrowthPlug Care. All rights reserved. Photos: Pexels.</span>
          <a href="#top">Back to top ↑</a>
        </div>
      </footer>
    </div>
  );
}
