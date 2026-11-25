import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  FileText,
  ListChecks,
  Paperclip,
  PenLine,
  Star,
  HeartPulse,
  Menu,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { ThemeButton } from '@growthplug-care/shared-ui';
import { CareHero } from '../overview/CareHero';
import { AuditEvidenceArt, HomesNetworkArt, ProductPreviewArt } from './LandingArt';
import styles from './CareLandingPage.module.css';

export function CareLandingPage() {
  return (
    <div className={styles.site}>
      <a className={styles.skipLink} href="#main">Skip to content</a>

      <header className={styles.header}>
        <div className={styles.shell + ' ' + styles.headerRow}>
          <Link href="/" className={styles.brand} aria-label="GrowthPlug Care home">
            <span className={styles.brandMark} aria-hidden="true"><HeartPulse /></span>
            <span className={styles.brandText}>
              <strong>GrowthPlug Care</strong>
              <small>Care, connected</small>
            </span>
          </Link>

          <div className={styles.headerActions}>
            <nav className={styles.desktopNav} aria-label="Main navigation">
              <a href="#platform">Platform</a>
              <a href="#how-it-works">How it works</a>
              <a href="#care-first">Care first</a>
              <Link href="/login/" className={styles.navButton}>Sign in <ArrowRight aria-hidden="true" /></Link>
            </nav>

            <div className={styles.themeSlot}><ThemeButton /></div>

            <details className={styles.mobileNav}>
              <summary aria-label="Open navigation"><Menu aria-hidden="true" /></summary>
              <nav aria-label="Mobile navigation">
                <a href="#platform">Platform</a>
                <a href="#how-it-works">How it works</a>
                <a href="#care-first">Care first</a>
                <Link href="/login/">Sign in</Link>
              </nav>
            </details>
          </div>
        </div>
      </header>

      <main id="main">
        <section className={styles.heroBand} id="top">
          <div className={styles.shell}>
            <CareHero
              variant="landing"
              title="Confidence in care. Clarity in compliance."
              subtitle="One connected place for care groups to manage standards, reviews, evidence and actions—so teams can see what needs attention and follow through."
              actions={
                <>
                  <a href="#platform" className={styles.primaryButton}>Explore the platform <ArrowRight aria-hidden="true" /></a>
                  <Link href="/login/" className={styles.secondaryButton}>Sign in</Link>
                </>
              }
            />
          </div>
        </section>

        <section className={styles.signalStrip} aria-label="Connected platform areas">
          <div className={styles.shell + ' ' + styles.signalRow}>
            <span className={styles.signalTitle}>One connected view of</span>
            <span><Check aria-hidden="true" /> Compliance</span>
            <span><Check aria-hidden="true" /> Audits</span>
            <span><Check aria-hidden="true" /> Actions</span>
            <span><Check aria-hidden="true" /> Home oversight</span>
          </div>
        </section>

        <section className={styles.section} id="platform">
          <div className={styles.shell}>
            <div className={styles.sectionIntro}>
              <p className={styles.eyebrow}>From activity to assurance</p>
              <h2>Make important work easier to see—and easier to finish.</h2>
              <p>Bring day-to-day checks and group oversight together. GrowthPlug Care helps teams keep work visible, respond to gaps and track follow-through.</p>
            </div>

            <div className={styles.capabilityGrid}>
              <article className={styles.capabilityCard}>
                <span className={styles.cardIcon}><ClipboardCheck aria-hidden="true" /></span>
                <h3>Compliance and audits</h3>
                <p>Keep requirements and reviews organised, add evidence and see where follow-up is needed.</p>
              </article>
              <article className={styles.capabilityCard}>
                <span className={styles.cardIcon}><Check aria-hidden="true" /></span>
                <h3>Actions and improvement</h3>
                <p>Give next steps a clear owner and due date, then follow progress through to review.</p>
              </article>
              <article className={styles.capabilityCard}>
                <span className={styles.cardIcon}><UsersRound aria-hidden="true" /></span>
                <h3>Group oversight</h3>
                <p>Bring homes, teams, roles and activity into one view for day-to-day oversight.</p>
              </article>
            </div>

            <figure className={styles.previewFigure}>
              <ProductPreviewArt />
              <figcaption>One overview for the whole group: scores, homes and open actions, kept up to date.</figcaption>
            </figure>
          </div>
        </section>

        <section className={styles.workflowSection} id="how-it-works">
          <div className={styles.shell + ' ' + styles.workflowGrid}>
            <div className={styles.workflowIntro}>
              <p className={styles.eyebrow}>A clearer daily rhythm</p>
              <h2>Know what is happening. Know who is on it.</h2>
              <p>Keep each step connected, from the first check through to follow-up and review.</p>
            </div>
            <ol className={styles.steps}>
              <li>
                <span className={styles.stepNumber}>01</span>
                <div><h3>Set the standard</h3><p>Organise homes and teams, set requirements and assign reviews.</p></div>
              </li>
              <li>
                <span className={styles.stepNumber}>02</span>
                <div><h3>Capture the work</h3><p>Record a review, add evidence and connect it to the right requirement.</p></div>
              </li>
              <li>
                <span className={styles.stepNumber}>03</span>
                <div><h3>Resolve and learn</h3><p>Assign actions, review progress and keep a clear record of what changed.</p></div>
              </li>
            </ol>
          </div>

          <div className={styles.shell + ' ' + styles.captureRow}>
            <div className={styles.captureArt}><AuditEvidenceArt /></div>
            <div className={styles.captureCopy}>
              <p className={styles.eyebrow}>Every review, fully recorded</p>
              <h3>Everything a review needs, in one place.</h3>
              <ul className={styles.captureList}>
                <li>
                  <span className={styles.captureIcon}><Star aria-hidden="true" /></span>
                  <div><strong>Clear ratings and answers</strong><p>Scores, yes or no checks and notes, with questions that only appear when they matter.</p></div>
                </li>
                <li>
                  <span className={styles.captureIcon}><Paperclip aria-hidden="true" /></span>
                  <div><strong>Evidence attached</strong><p>Photos and documents sit beside the finding they support.</p></div>
                </li>
                <li>
                  <span className={styles.captureIcon}><PenLine aria-hidden="true" /></span>
                  <div><strong>Signed off</strong><p>A signature records who completed and who approved each review.</p></div>
                </li>
                <li>
                  <span className={styles.captureIcon}><ListChecks aria-hidden="true" /></span>
                  <div><strong>Actions raised automatically</strong><p>Findings become actions with an owner and a due date.</p></div>
                </li>
                <li>
                  <span className={styles.captureIcon}><FileText aria-hidden="true" /></span>
                  <div><strong>A report ready to share</strong><p>Download a PDF of any completed audit for inspections and meetings.</p></div>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className={styles.careSection} id="care-first">
          <div className={styles.shell + ' ' + styles.carePanel}>
            <span className={styles.careIcon}><ShieldCheck aria-hidden="true" /></span>
            <div>
              <p className={styles.eyebrow}>Care first, always</p>
              <h2>Care stays human. Oversight stays connected.</h2>
              <p>Support person-centred care with clearer checks and follow-through, while keeping teams focused on the people who matter.</p>
            </div>
            <div className={styles.careArt}><HomesNetworkArt /></div>
          </div>
        </section>

        <section className={styles.signInSection}>
          <div className={styles.shell + ' ' + styles.signInPanel}>
            <div>
              <p className={styles.eyebrow}>Already part of GrowthPlug Care?</p>
              <h2>Your care overview is one sign-in away.</h2>
            </div>
            <Link href="/login/" className={styles.primaryButton}>Sign in to your account <ArrowRight aria-hidden="true" /></Link>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.shell + ' ' + styles.footerGrid}>
          <div className={styles.footerAbout}>
            <Link href="/" className={styles.footerBrand}>
              <span className={styles.brandMark} aria-hidden="true"><HeartPulse /></span>
              GrowthPlug Care
            </Link>
            <p>Every operation. Every standard. Every day.</p>
            <p>Compliance and governance for care groups, with the people who give care at the centre.</p>
          </div>

          <nav className={styles.footerColumn} aria-label="Platform">
            <h3>Platform</h3>
            <a href="#platform">What it does</a>
            <a href="#how-it-works">How it works</a>
            <a href="#care-first">Care first</a>
          </nav>

          <nav className={styles.footerColumn} aria-label="Account">
            <h3>Your account</h3>
            <Link href="/login/">Sign in</Link>
            <Link href="/forgot-password/">Forgot your password?</Link>
            <span>New here? Your organisation administrator will send you an invitation.</span>
          </nav>
        </div>
        <div className={styles.footerBase}>
          <div className={styles.shell + ' ' + styles.footerBaseRow}>
            <span>© {new Date().getFullYear()} GrowthPlug Care. All rights reserved.</span>
            <a href="#top">Back to top ↑</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
