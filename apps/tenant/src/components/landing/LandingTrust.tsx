import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { LANDING_DEMO_URL, LANDING_FAQS, LANDING_PHOTOS, LANDING_SECURITY } from '../../constants/landing';
import { LandingIcon } from './LandingIcon';
import styles from './CareLandingPage.module.css';

/** The care promise, security, common questions, and the two ways to finish: see the platform or sign in. */
export function LandingTrust() {
  return (
    <>
      <section className={styles.careBanner} id="care">
        <img src={LANDING_PHOTOS.care.src} alt={LANDING_PHOTOS.care.alt} loading="lazy" />
        <div className={styles.shell}>
          <div className={styles.careCopy}>
            <span className={styles.eyebrow}>Care first, always</span>
            <h2>Care stays human. <em className={styles.accent}>Oversight stays connected.</em></h2>
            <p>Support person-centred care with clearer checks and follow-through, while keeping teams focused on the people who matter.</p>
            <div><a className={styles.primaryButton} href="#platform">See how it supports your teams <ArrowRight aria-hidden="true" /></a></div>
          </div>
        </div>
      </section>

      <section className={styles.section} id="security">
        <div className={`${styles.shell} ${styles.security}`}>
          <div className={styles.securityCopy}>
            <span className={styles.eyebrow}>Security and privacy</span>
            <h2>Built for <em className={styles.accent}>sensitive care records.</em></h2>
            <p className={styles.sub}>Resident and staff information deserves the same care as the people it describes. Access is shaped around your homes, teams and roles.</p>
          </div>
          <div className={styles.securityGrid}>
            {LANDING_SECURITY.map((item) => (
              <div className={`${styles.panel} ${styles.securityItem}`} key={item.title}>
                <span className={styles.icon}><LandingIcon name={item.icon} /></span>
                <b>{item.title}</b>
                <p>{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.tinted}`} id="faq">
        <div className={`${styles.shell} ${styles.faq}`}>
          <div className={styles.faqCopy}>
            <span className={styles.eyebrow}>Questions</span>
            <h2>Good to know <em className={styles.accent}>before you start.</em></h2>
            <p className={styles.sub}>Already using GrowthPlug Care? Your organisation administrator can answer questions about your own set-up.</p>
          </div>
          <div className={styles.faqList}>
            {LANDING_FAQS.map((item, index) => (
              <details key={item.question} open={index === 0}><summary>{item.question}</summary><p>{item.answer}</p></details>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.finish} id="demo">
        <div className={`${styles.shell} ${styles.finishGrid}`}>
          <div className={`${styles.finishCard} ${styles.finishDark}`}>
            <div>
              <span className={styles.eyebrow}>{LANDING_DEMO_URL ? 'New to GrowthPlug Care?' : 'Take a closer look'}</span>
              <h2>See it with <em className={styles.accent}>your homes</em> in mind.</h2>
              <p>{LANDING_DEMO_URL ? 'A short walkthrough of the platform, shaped around how your group runs reviews today.' : 'See how reviews, evidence and actions fit together across your homes.'}</p>
            </div>
            <div className={styles.ctas}>
              {LANDING_DEMO_URL ? <a className={styles.primaryButton} href={LANDING_DEMO_URL}>Book a demo <ArrowRight aria-hidden="true" /></a> : null}
              <a className={LANDING_DEMO_URL ? styles.ghostOnDark : styles.primaryButton} href="#platform">Explore the platform</a>
            </div>
          </div>
          <div className={styles.finishCard} id="signin">
            <div>
              <span className={styles.eyebrow}>Already a customer?</span>
              <h2>Your care overview is one sign-in away.</h2>
              <p>New team member? Your organisation administrator will send you an invitation.</p>
            </div>
            <Link href="/login/" className={styles.ghostButton}>Sign in to your account <ArrowRight aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
