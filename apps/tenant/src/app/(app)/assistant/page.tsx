'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AssistantCapabilities, AssistantHistoryItem } from '@growthplug-care/shared-types';
import { PageHeader } from '@growthplug-care/shared-ui';
import { AssistantHistory } from '../../../components/assistant/AssistantHistory';
import { AssistantMessage } from '../../../components/assistant/AssistantMessage';
import styles from '../../../components/assistant/Assistant.module.css';
import { ASSISTANT_INTRO, ASSISTANT_LOCAL_NOTE, ASSISTANT_QUESTION_MAX_LENGTH, ASSISTANT_SINGLE_QUESTION_NOTE, ASSISTANT_WARNING } from '../../../constants/assistant';
import type { AssistantChatMessage } from '../../../interfaces/assistant.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';
import { useCareHomeStore } from '../../../store/care-home.store';

let messageNumber = 0;
const nextId = () => `message-${++messageNumber}`;

export default function AssistantPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [capabilities, setCapabilities] = useState<AssistantCapabilities | null>(null);
  const [messages, setMessages] = useState<AssistantChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    services.assistant.capabilities().then(setCapabilities).catch(() => undefined);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  const ask = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 3 || busy) return;
    setMessages((current) => [...current, { id: nextId(), role: 'user', text: trimmed }]);
    setQuestion('');
    setBusy(true);
    try {
      const result = await services.assistant.ask(trimmed, careHomeId || undefined);
      setMessages((current) => [...current, { id: nextId(), role: 'assistant', text: result.answer, references: result.references, draft: result.draft, provider: result.provider }]);
      setCapabilities((current) => (current ? { ...current, provider: result.provider, remainingToday: result.remainingToday } : current));
    } catch (error) {
      setMessages((current) => [...current, { id: nextId(), role: 'assistant', text: messageOf(error), failed: true }]);
    } finally {
      setBusy(false);
    }
  }, [busy, careHomeId]);

  function showEarlier(item: AssistantHistoryItem) {
    setMessages([
      { id: nextId(), role: 'user', text: item.question },
      { id: nextId(), role: 'assistant', text: item.answer, references: item.references, provider: item.provider.startsWith('gemini') ? 'gemini' : 'local' },
    ]);
    setHistoryOpen(false);
  }

  const remaining = capabilities?.remainingToday;
  return (
    <>
      <PageHeader
        title="AI compliance assistant"
        subtitle="Find policies and understand your compliance position in plain language."
        actions={<><Link href="/guides/" className="btn" style={{ minHeight: 44 }}>Product guide</Link><button type="button" className="btn" style={{ minHeight: 44 }} onClick={() => setHistoryOpen(true)}>Earlier questions</button></>}
      />
      <div className={styles.layout}>
        <p className={styles.notice} role="note">{ASSISTANT_WARNING}</p>
        {capabilities?.provider === 'local' ? <p className={styles.noticeMuted} role="note">{ASSISTANT_LOCAL_NOTE}</p> : null}

        <section aria-label="Things you can ask">
          <p className={styles.who}>{ASSISTANT_INTRO}</p>
          <div className={styles.chips}>
            {(capabilities?.capabilities ?? []).map((capability) => (
              <button key={capability.key} type="button" className={styles.chip} disabled={busy} title={capability.example} onClick={() => setQuestion(capability.example)}>{capability.label}</button>
            ))}
          </div>
        </section>

        <ul className={styles.thread} aria-live="polite" aria-label="Conversation">
          {!messages.length ? <li className={styles.empty}>Choose a suggestion above or type your own question below. {ASSISTANT_SINGLE_QUESTION_NOTE}</li> : null}
          {messages.map((message) => <AssistantMessage key={message.id} message={message} />)}
          {busy ? <li className={`${styles.message} ${styles.thinking}`} role="status">Looking through your records…</li> : null}
        </ul>
        <div ref={bottomRef} />

        <form className={styles.composer} onSubmit={(event) => { event.preventDefault(); void ask(question); }}>
          <label htmlFor="assistant-question" className={styles.who}>Your question</label>
          <textarea
            id="assistant-question"
            value={question}
            maxLength={ASSISTANT_QUESTION_MAX_LENGTH}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); void ask(question); } }}
            placeholder="For example: Which policy covers medication errors?"
          />
          <div className={styles.composerRow}>
            <span className={styles.counter}>{question.length}/{ASSISTANT_QUESTION_MAX_LENGTH}{remaining !== undefined ? ` · ${remaining} questions left today` : ''}</span>
            <button type="submit" className="btn primary" style={{ minHeight: 44 }} disabled={busy || question.trim().length < 3 || remaining === 0}>{busy ? 'Working…' : 'Ask'}</button>
          </div>
        </form>
      </div>
      <AssistantHistory open={historyOpen} onClose={() => setHistoryOpen(false)} onOpen={showEarlier} />
    </>
  );
}
