'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { CONTINUITY_PLAN_TYPE_LABELS, type EmergencyView } from '@growthplug-care/shared-types';
import { PageHeader, SelectField, formatDateTime } from '@growthplug-care/shared-ui';
import styles from '../../../../components/continuity/EmergencyView.module.css';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** How many of the most urgent contacts are shown large at the top. */
const RING_FIRST_COUNT = 6;

function EmergencyPageView() {
  const router = useRouter();
  const params = useSearchParams();
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const careHomeId = params.get('careHomeId') ?? (contextHomeId || (homes.length === 1 ? homes[0].id : ''));
  const [view, setView] = useState<EmergencyView | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!careHomeId) return;
    setView(null);
    setProblem('');
    services.continuity.emergency(careHomeId).then(setView).catch((error) => setProblem(messageOf(error)));
  }, [careHomeId]);

  const chooser = (
    <div className={styles.noPrint} style={{ maxWidth: 360 }}>
      <SelectField label="Care home" value={careHomeId} onChange={(value) => router.replace(`/continuity/emergency/?careHomeId=${value}`)} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" />
    </div>
  );

  if (!careHomeId) return <div className={styles.page}><PageHeader title="Emergency view" subtitle="Choose a home to see its plans and the people to ring." />{chooser}</div>;
  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/continuity/">Back to continuity</Link></p></div>;
  if (!view) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const first = view.priorityContacts.slice(0, RING_FIRST_COUNT);
  return (
    <div className={styles.page}>
      <div className={styles.noPrint}>
        <PageHeader
          title="Emergency view"
          subtitle="Everything needed in an emergency, on one page. Print it and keep a copy at the front desk."
          actions={<><Link href="/continuity/" className="btn">Back</Link><button type="button" className="btn primary" onClick={() => window.print()}>Print this page</button></>}
        />
        {chooser}
      </div>
      <h1 style={{ marginTop: '.5rem' }}>{view.careHomeName}: emergency plans</h1>
      <p className={styles.meta}>Live plans as at {formatDateTime(view.generatedAt)}. If a plan has changed since, ask for a fresh printout.</p>

      <h2>Ring first</h2>
      {first.length ? (
        <ol className={styles.ring}>
          {first.map((contact, index) => (
            <li key={contact.id} className={styles.contact}>
              <p className={styles.contactName}>{index + 1}. {contact.name}</p>
              {contact.role ? <p className={styles.contactRole}>{contact.role}</p> : null}
              <a className={styles.phone} href={`tel:${contact.phone.replace(/\s+/g, '')}`}>{contact.phone}</a>
            </li>
          ))}
        </ol>
      ) : <p className="muted">No contacts are recorded on the live plans. Add them to each plan.</p>}

      {!view.plans.length ? <div className="card empty"><strong>There are no live plans for this home.</strong><p>Plans appear here once someone has approved them.</p></div> : null}
      {view.plans.map((plan) => (
        <section key={plan.id} className={styles.plan}>
          <h2 className={styles.planTitle}>{plan.title}</h2>
          <p className={styles.meta}>{CONTINUITY_PLAN_TYPE_LABELS[plan.type]} · {plan.reference} v{plan.versionNumber} · {plan.appliesTo === 'ORGANISATION' ? 'applies to every home' : 'this home'}</p>
          {plan.scenario ? <p><strong>When:</strong> {plan.scenario}</p> : null}
          {plan.content ? <p className={styles.steps}>{plan.content}</p> : null}
          {plan.contacts.length ? (
            <>
              <h3>For this plan, ring</h3>
              <ul style={{ fontSize: '1.15rem', lineHeight: 1.6 }}>
                {plan.contacts.map((contact) => <li key={contact.id}><strong>{contact.name}</strong>{contact.role ? ` (${contact.role})` : ''}: <a href={`tel:${contact.phone.replace(/\s+/g, '')}`}>{contact.phone}</a></li>)}
              </ul>
            </>
          ) : null}
        </section>
      ))}
    </div>
  );
}

export default function EmergencyPage() {
  return (
    <Suspense fallback={null}>
      <EmergencyPageView />
    </Suspense>
  );
}
