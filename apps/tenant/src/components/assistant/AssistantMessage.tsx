'use client';

import Link from 'next/link';
import { toast } from '@growthplug-care/shared-ui';
import { ASSISTANT_COPIED, ASSISTANT_COPY_FAILED, ASSISTANT_REFERENCE_LABELS } from '../../constants/assistant';
import type { AssistantChatMessage } from '../../interfaces/assistant.interface';
import styles from './Assistant.module.css';

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(ASSISTANT_COPIED);
  } catch {
    toast(ASSISTANT_COPY_FAILED, 'error');
  }
}

/** One message in the conversation. Answers list the records they used, and drafts can be copied. */
export function AssistantMessage({ message }: { message: AssistantChatMessage }) {
  const isUser = message.role === 'user';
  return (
    <li className={`${styles.message}${isUser ? ` ${styles.user}` : ''}${message.failed ? ` ${styles.failed}` : ''}`}>
      <p className={styles.who}>{isUser ? 'You asked' : 'Assistant'}</p>
      {message.draft ? <span className={styles.draft}>Draft: not saved</span> : null}
      <p className={styles.text} role={message.failed ? 'alert' : undefined}>{message.text}</p>
      {message.references?.length ? (
        <>
          <p className={styles.who}>Records used</p>
          <ul className={styles.sources}>
            {message.references.map((reference) => (
              <li key={`${reference.type}:${reference.id}`}>
                <span className={styles.kind}>{ASSISTANT_REFERENCE_LABELS[reference.type] ?? reference.type}</span>
                <Link href={reference.link}>{reference.type === 'REGISTER' ? reference.title : `${reference.reference}: ${reference.title}`}</Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {!isUser && !message.failed ? (
        <div className={styles.tools}>
          <button type="button" className="btn small" style={{ minHeight: 44 }} onClick={() => copy(message.text)}>{message.draft ? 'Copy draft' : 'Copy answer'}</button>
        </div>
      ) : null}
    </li>
  );
}
