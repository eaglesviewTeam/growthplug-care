import { ArrowRight, Check, Heart } from 'lucide-react';
import { LANDING_DEMO_URL, LANDING_PHOTOS } from '../../constants/landing';
import styles from './CareLandingPage.module.css';
import Link from 'next/link';

/** The first screen: the promise, two ways in, and a photo with sample figures on top of it. */
export function LandingHero() {
  return (
    <section className={styles.hero} id="top">
      <div className={`${styles.shell} ${styles.heroGrid}`}>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}>GrowthPlug Care · Care, connected</span>
          <h1>Confidence in care. <em className={styles.accent}>Clarity</em> in compliance.</h1>
          <p className={styles.lead}>One connected place for care groups to manage standards, reviews, evidence and actions, so your teams can see what needs attention and spend more time with residents.</p>
          <div className={styles.ctas}>
            {LANDING_DEMO_URL ? <a className={styles.primaryButton} href={LANDING_DEMO_URL}>Book a demo <ArrowRight aria-hidden="true" /></a> : <Link className={styles.primaryButton} href="/login/">Sign in <ArrowRight aria-hidden="true" /></Link>}
            <a className={styles.ghostButton} href="#platform">Explore the platform</a>
          </div>
          <ul className={styles.trust}>
            <li><Check aria-hidden="true" />Care in view</li>
            <li><Check aria-hidden="true" />Clear follow-through</li>
            <li><Check aria-hidden="true" />Inspection-ready records</li>
          </ul>
        </div>
        <div className={styles.heroVisual}>
          <div className={`${styles.photo} ${styles.heroPhoto}`}><img src={LANDING_PHOTOS.hero.src} alt={LANDING_PHOTOS.hero.alt} width={1400} height={2100} fetchPriority="high" /></div>
          <div className={`${styles.float} ${styles.floatScore}`}>
            <div className={styles.floatTop}>Overall compliance <span className={styles.pillGood}>On track</span></div>
            <b>78%</b>
            <div className={styles.meter}><i style={{ width: '78%' }} /></div>
            <small>3 homes in view</small>
          </div>
          <div className={`${styles.float} ${styles.floatCheck}`}>
            <span className={styles.floatDot}><Heart aria-hidden="true" /></span>
            <span><b>Wellbeing check done</b><small>Willow Court · 10:42</small></span>
          </div>
          <p className={styles.caption}>Sample figures shown</p>
        </div>
      </div>
    </section>
  );
}
