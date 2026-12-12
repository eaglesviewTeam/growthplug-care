import { Check } from 'lucide-react';
import { LANDING_HOMES, LANDING_PHOTOS, LANDING_ROLES } from '../../constants/landing';
import styles from './CareLandingPage.module.css';

const CAPABILITIES = [
  { photo: LANDING_PHOTOS.audits, title: 'Compliance and audits', text: 'Keep requirements and reviews organised, add evidence and see where follow-up is needed.' },
  { photo: LANDING_PHOTOS.actions, title: 'Actions and improvement', text: 'Give next steps a clear owner and due date, then follow progress through to review.' },
  { photo: LANDING_PHOTOS.oversight, title: 'Group oversight', text: 'Bring homes, teams, roles and activity into one view for day-to-day oversight.' },
];

const STRIP_ITEMS = ['Compliance', 'Audits', 'Actions', 'Home oversight'];
/** Each half of the marquee repeats the words enough times to be wider than a large screen. */
const STRIP_REPEATS = [0, 1, 2];

/** What the product does, who it is for, and a sample of the group overview. */
export function LandingPlatform() {
  return (
    <>
      <section className={styles.strip} aria-label="Connected platform areas">
        <div className={`${styles.shell} ${styles.stripRow}`}>
          <span className={styles.stripLabel}>One connected view of</span>
          <div className={styles.marquee}>
            <div className={styles.marqueeTrack}>
              {[false, true].map((copy) => (
                <div className={styles.marqueeGroup} key={String(copy)} aria-hidden={copy || undefined}>
                  {STRIP_REPEATS.flatMap((_, round) => STRIP_ITEMS.map((label) => <b key={`${round}-${label}`}><Check aria-hidden="true" />{label}</b>))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section} id="platform">
        <div className={styles.shell}>
          <div className={styles.intro}>
            <div><span className={styles.eyebrow}>From activity to assurance</span><h2>Make important work easier to see, <em className={styles.accent}>and easier to finish.</em></h2></div>
            <p>Bring day-to-day checks and group oversight together. GrowthPlug Care helps teams keep work visible, respond to gaps and track follow-through.</p>
          </div>
          <div className={styles.triple}>
            {CAPABILITIES.map((item) => (
              <article className={styles.card} key={item.title}>
                <div className={`${styles.photo} ${styles.cardPhoto}`}><img src={item.photo.src} alt={item.photo.alt} loading="lazy" /></div>
                <div className={styles.cardBody}><h3>{item.title}</h3><p>{item.text}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.noTop}`} id="who">
        <div className={styles.shell}>
          <div className={styles.intro}>
            <div><span className={styles.eyebrow}>Who it&apos;s for</span><h2>Built for everyone <em className={styles.accent}>who keeps care going.</em></h2></div>
            <p>From the boardroom to the bedside, each person sees what they need and nothing they don&apos;t.</p>
          </div>
          <div className={styles.roles}>
            {LANDING_ROLES.map((role) => (
              <article className={styles.role} key={role.tag}>
                <img src={role.photo.src} alt={role.photo.alt} loading="lazy" />
                <div className={styles.roleBody}>
                  <span className={styles.roleTag}>{role.tag}</span>
                  <h3>{role.title}</h3>
                  <ul>{role.points.map((point) => <li key={point}>{point}</li>)}</ul>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.tinted}`}>
        <div className={styles.shell}>
          <div className={styles.intro}>
            <div><span className={styles.eyebrow}>Your group at a glance</span><h2>One overview for the <em className={styles.accent}>whole group.</em></h2></div>
            <p>Scores, homes and open actions, kept up to date, so managers walk the floor knowing where to look.</p>
          </div>
          <div className={styles.overview}>
            <div className={`${styles.panel} ${styles.dash}`}>
              <div className={styles.dashTop}><h3>Group compliance</h3><small>Sample data</small></div>
              <div className={styles.bigScore}><b>78%</b><span>overall · 3 homes in view · on track</span></div>
              <div className={styles.homes}>
                {LANDING_HOMES.map((home) => (
                  <div className={styles.home} key={home.name}>
                    <span>{home.name}</span>
                    <div className={styles.bar} role="img" aria-label={`${home.name}: ${home.score}%`}><i className={styles[`tone_${home.tone}`]} style={{ width: `${home.score}%` }} /></div>
                    <em>{home.score}%</em>
                  </div>
                ))}
              </div>
              <div className={styles.actions}>
                <h4>Open actions</h4>
                <div className={styles.action}>Update the medication audit<span>Due Friday</span></div>
                <div className={styles.action}>Refresh fire safety evidence<span>Due next week</span></div>
              </div>
            </div>
            <div className={styles.sidePhoto}>
              <img src={LANDING_PHOTOS.overview.src} alt={LANDING_PHOTOS.overview.alt} loading="lazy" />
              <p>Less time chasing paperwork. More time in the room with the people you care for.</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
