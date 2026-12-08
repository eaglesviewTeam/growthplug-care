'use client';

import { useEffect, useState } from 'react';
import type { ToastMessage } from '../interfaces/ui.interface';

type Listener = (message: ToastMessage) => void;
const listeners = new Set<Listener>();
let counter = 0;
const TOAST_MS = 4200;

/** Call from anywhere: `toast('Saved')` or `toast(message, 'error')`. */
export function toast(text: string, kind: ToastMessage['kind'] = 'info'): void {
  const message = { id: ++counter, text, kind };
  listeners.forEach((listener) => listener(message));
}

export function ToastHost() {
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  useEffect(() => {
    const listener: Listener = (message) => {
      // The same message shown again replaces the one on screen instead of stacking, and at most four show at once.
      setMessages((current) => [...current.filter((entry) => entry.text !== message.text), message].slice(-4));
      setTimeout(() => setMessages((current) => current.filter((entry) => entry.id !== message.id)), TOAST_MS);
    };
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, []);
  return (
    <div className="toast-host" aria-live="polite">
      {messages.map((message) => <div key={message.id} className={`toast ${message.kind}`} role="status">{message.text}</div>)}
    </div>
  );
}
