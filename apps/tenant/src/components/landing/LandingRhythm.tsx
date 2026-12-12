import { Camera } from 'lucide-react';
import { LANDING_AFTER, LANDING_BEFORE, LANDING_FEATURES, LANDING_PHOTOS, LANDING_STEPS } from '../../constants/landing';
import { LandingIcon } from './LandingIcon';
import styles from './CareLandingPage.module.css';

/** The daily rhythm, the before and after, and what a recorded review holds. */
export function LandingRhythm() {
  return (
    <>
      <section className={styles.section} id="how">
        <div className={`${styles.shell} ${styles.rhythm}`}>
          <div className={`${styles.photo} ${styles.rhythmPhoto}`}><img src={LANDING_PHOTOS.rhythm.src} alt={LANDING_PHOTOS.rhythm.alt} loading="lazy" /></div>
          <div className={styles.rhythmCopy}>
            <span className={styles.eyebrow}>A clearer daily rhythm</span>
            <h2>Know what&apos;s happening. <em className={styles.accent}>Know who&apos;s on it.</em></h2>
            <p className={styles.sub}>Keep each step connected, from the first check through to follow-up and review.</p>
            <ol className={styles.steps}>
              {LANDING_STEPS.map((step, index) => (
                <li key={step.title}><span className={styles.stepNumber}>{index + 1}</span><div><b>{step.title}</b><span>{step.text}</span></div></li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.noTop}`}>
        <div className={styles.shell}>
          <div className={styles.intro}>
            <div><span className={styles.eyebrow}>Before and after</span><h2>From binders and chasing, <em className={styles.accent}>to one clear view.</em></h2></div>
            <p>Reviews are quick to complete on the floor, so records are made when the care happens, not at the end of a long shift.</p>
          </div>
          <div className={styles.beforeAfter}>
            <div className={`${styles.panel} ${styles.column} ${styles.before}`}><span className={styles.columnLabel}>Without GrowthPlug Care</span><h3>Paper, spreadsheets and memory</h3><ul>{LANDING_BEFORE.map((line) => <li key={line}>{line}</li>)}</ul></div>
            <div className={`${styles.panel} ${styles.column} ${styles.after}`}><span className={styles.columnLabel}>With GrowthPlug Care</span><h3>One connected record</h3><ul>{LANDING_AFTER.map((line) => <li key={line}>{line}</li>)}</ul></div>
            <div className={styles.phone} role="img" aria-label="Phone screen showing a review in progress">
              <div className={styles.screen}>
                <div className={styles.screenTop}><span>9:41</span><span>Elm Grove</span></div>
                <div><h4>Daily wellbeing check</h4><small>Room 12 · Question 3 of 8</small></div>
                <div className={styles.question}><b>Has fluid intake been recorded today?</b><div className={styles.choices}><span className={styles.chosen}>Yes</span><span>No</span><span>N/A</span></div></div>
                <div className={styles.question}><b>How settled is the resident?</b><span className={styles.stars}>★★★★☆</span></div>
                <div className={styles.question}><b>Evidence</b><div className={styles.attached}><i><Camera aria-hidden="true" /></i>Fluid chart photo added</div></div>
                <div className={styles.save}>Save and continue</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.tinted}`}>
        <div className={styles.shell}>
          <div className={styles.intro}>
            <div><span className={styles.eyebrow}>Every review, fully recorded</span><h2>Everything a review needs, <em className={styles.accent}>in one place.</em></h2></div>
            <p>From the first question to the signature, every finding stays connected to its evidence and its next step.</p>
          </div>
          <div className={styles.features}>
            <div className={`${styles.panel} ${styles.auditCard}`}>
              <div className={`${styles.photo} ${styles.auditPhoto}`}><img src={LANDING_PHOTOS.review.src} alt={LANDING_PHOTOS.review.alt} loading="lazy" /></div>
              <div className={styles.auditBody}>
                <div className={styles.auditRow}><b>Medication audit · Oakfield House</b><span className={styles.pillGood}>Signed off</span></div>
                <div className={styles.auditRow}><span className={styles.muted}>Audit score</span><span className={styles.auditScore}>92%</span></div>
                <small className={styles.muted}>Sample record</small>
              </div>
            </div>
            {LANDING_FEATURES.map((feature) => (
              <div className={`${styles.panel} ${styles.feature}`} key={feature.title}>
                <span className={styles.icon}><LandingIcon name={feature.icon} /></span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
