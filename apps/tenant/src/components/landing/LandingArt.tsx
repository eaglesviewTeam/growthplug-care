import styles from './LandingArt.module.css';

/** A calm picture of the product: a compliance score, home comparison and open actions. */
export function ProductPreviewArt() {
  return (
    <svg className={styles.art} viewBox="0 0 640 340" role="img" aria-labelledby="preview-title preview-desc" focusable="false">
      <title id="preview-title">The GrowthPlug Care overview</title>
      <desc id="preview-desc">A dashboard showing an overall compliance score, a comparison of care homes and a short list of open actions.</desc>
      <rect className={styles.window} x="4" y="4" width="632" height="332" rx="20" />
      <path className={styles.bar} d="M4 24a20 20 0 0 1 20-20h592a20 20 0 0 1 20 20v28H4V24Z" />
      <circle className={styles.dotA} cx="30" cy="28" r="6" />
      <circle className={styles.dotB} cx="50" cy="28" r="6" />
      <circle className={styles.dotC} cx="70" cy="28" r="6" />
      <rect className={styles.chip} x="410" y="19" width="200" height="18" rx="9" />

      <rect className={styles.card} x="28" y="76" width="190" height="236" rx="16" />
      <text className={styles.label} x="46" y="104">OVERALL COMPLIANCE</text>
      <circle className={styles.ringTrack} cx="123" cy="186" r="52" />
      <circle className={styles.ring} cx="123" cy="186" r="52" strokeDasharray="326" strokeDashoffset="72" transform="rotate(-90 123 186)" />
      <text className={styles.score} x="123" y="194" textAnchor="middle">78%</text>
      <text className={styles.hint} x="123" y="268" textAnchor="middle">3 homes in view</text>
      <rect className={styles.pill} x="62" y="278" width="122" height="22" rx="11" />
      <text className={styles.pillText} x="123" y="293" textAnchor="middle">On track</text>

      <rect className={styles.card} x="236" y="76" width="376" height="130" rx="16" />
      <text className={styles.label} x="254" y="104">CARE HOMES</text>
      <g>
        <text className={styles.rowName} x="254" y="132">Oakfield House</text>
        <rect className={styles.track} x="372" y="122" width="190" height="10" rx="5" />
        <rect className={styles.fill} x="372" y="122" width="160" height="10" rx="5" />
        <text className={styles.rowValue} x="574" y="132">84%</text>
        <text className={styles.rowName} x="254" y="158">Willow Court</text>
        <rect className={styles.track} x="372" y="148" width="190" height="10" rx="5" />
        <rect className={styles.fill} x="372" y="148" width="136" height="10" rx="5" />
        <text className={styles.rowValue} x="574" y="158">72%</text>
        <text className={styles.rowName} x="254" y="184">Elm Grove</text>
        <rect className={styles.track} x="372" y="174" width="190" height="10" rx="5" />
        <rect className={styles.fillWarm} x="372" y="174" width="104" height="10" rx="5" />
        <text className={styles.rowValue} x="574" y="184">55%</text>
      </g>

      <rect className={styles.card} x="236" y="220" width="376" height="92" rx="16" />
      <text className={styles.label} x="254" y="246">OPEN ACTIONS</text>
      <circle className={styles.tick} cx="262" cy="268" r="7" />
      <path className={styles.tickMark} d="m258.500 268 2.800 2.800 5-5.500" />
      <text className={styles.rowName} x="278" y="272">Update the medication audit</text>
      <text className={styles.hint} x="590" y="272" textAnchor="end">Due Friday</text>
      <circle className={styles.tickOpen} cx="262" cy="294" r="7" />
      <text className={styles.rowName} x="278" y="298">Refresh fire safety evidence</text>
      <text className={styles.hint} x="590" y="298" textAnchor="end">Due next week</text>
    </svg>
  );
}

/** A checklist with evidence and a signature: the audit and follow-through side of the product. */
export function AuditEvidenceArt() {
  return (
    <svg className={styles.art} viewBox="0 0 420 300" role="img" aria-labelledby="audit-title audit-desc" focusable="false">
      <title id="audit-title">An audit checklist with evidence</title>
      <desc id="audit-desc">A clipboard with completed checks, an attached photo and a signature line.</desc>
      <rect className={styles.softBlob} x="8" y="20" width="404" height="270" rx="30" />
      <rect className={styles.clipboard} x="86" y="30" width="248" height="250" rx="18" />
      <rect className={styles.clip} x="160" y="18" width="100" height="28" rx="10" />
      <circle className={styles.clipHole} cx="210" cy="32" r="4" />

      <g>
        <circle className={styles.tick} cx="120" cy="86" r="11" /><path className={styles.tickMark} d="m114.500 86 4 4 7-8" />
        <rect className={styles.line} x="144" y="80" width="150" height="10" rx="5" />
        <circle className={styles.tick} cx="120" cy="122" r="11" /><path className={styles.tickMark} d="m114.500 122 4 4 7-8" />
        <rect className={styles.line} x="144" y="116" width="120" height="10" rx="5" />
        <circle className={styles.tickWarm} cx="120" cy="158" r="11" /><path className={styles.tickMark} d="M120 152v7m0 4v.5" />
        <rect className={styles.line} x="144" y="152" width="136" height="10" rx="5" />
      </g>

      <rect className={styles.photo} x="110" y="182" width="86" height="56" rx="10" />
      <circle className={styles.photoSun} cx="132" cy="200" r="7" />
      <path className={styles.photoHill} d="M110 228c18-20 32-22 48-8 12-12 24-12 38 2v16H110v-10Z" />
      <path className={styles.signature} d="M214 226c10-22 16-22 12-4s6 14 16-2c-4 12 2 14 10 4 6-8 12-8 18-2" />
      <path className={styles.signLine} d="M210 240h96" />
      <text className={styles.hint} x="210" y="256">Signed off</text>

      <g className={styles.floatCard}>
        <rect className={styles.card} x="270" y="140" width="130" height="52" rx="12" />
        <circle className={styles.ringTrack2} cx="298" cy="166" r="13" />
        <circle className={styles.ring2} cx="298" cy="166" r="13" strokeDasharray="82" strokeDashoffset="22" transform="rotate(-90 298 166)" />
        <text className={styles.rowName} x="322" y="162">Audit score</text>
        <text className={styles.scoreSmall} x="322" y="180">92%</text>
      </g>
    </svg>
  );
}

/** A group of homes joined by one thread: group oversight. */
export function HomesNetworkArt() {
  return (
    <svg className={styles.art} viewBox="0 0 360 200" role="img" aria-labelledby="homes-title homes-desc" focusable="false">
      <title id="homes-title">Care homes connected as one group</title>
      <desc id="homes-desc">Three care homes joined by a single line, each with a small heart to show care in view.</desc>
      <path className={styles.link} d="M70 150c40-60 100-60 110-60s70 0 110 60" />
      <circle className={styles.hub} cx="180" cy="62" r="24" />
      <path className={styles.heart} d="M180 72s-11-6.500-11-14a6.200 6.200 0 0 1 11-3.500 6.200 6.200 0 0 1 11 3.500c0 7.500-11 14-11 14Z" />
      <g>
        <path className={styles.house} d="M30 176v-44l40-30 40 30v44H30Z" />
        <rect className={styles.door} x="58" y="148" width="24" height="28" rx="4" />
        <rect className={styles.windowSmall} x="42" y="130" width="14" height="14" rx="3" />
        <rect className={styles.windowSmall} x="84" y="130" width="14" height="14" rx="3" />
      </g>
      <g>
        <path className={styles.houseAlt} d="M140 176v-44l40-30 40 30v44h-80Z" />
        <rect className={styles.door} x="168" y="148" width="24" height="28" rx="4" />
        <rect className={styles.windowSmall} x="152" y="130" width="14" height="14" rx="3" />
        <rect className={styles.windowSmall} x="194" y="130" width="14" height="14" rx="3" />
      </g>
      <g>
        <path className={styles.house} d="M250 176v-44l40-30 40 30v44h-80Z" />
        <rect className={styles.door} x="278" y="148" width="24" height="28" rx="4" />
        <rect className={styles.windowSmall} x="262" y="130" width="14" height="14" rx="3" />
        <rect className={styles.windowSmall} x="304" y="130" width="14" height="14" rx="3" />
      </g>
      <path className={styles.ground} d="M10 180h340" />
    </svg>
  );
}
