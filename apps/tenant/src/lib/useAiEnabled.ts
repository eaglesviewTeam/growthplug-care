import { useEffect, useState } from 'react';
import { services } from './api';

let cached: boolean | null = null;

/** True once the server says AI is switched on (a Gemini key is set). The answer is kept for the rest of the visit. */
export function useAiEnabled(): boolean {
  const [enabled, setEnabled] = useState(cached ?? false);
  useEffect(() => {
    if (cached !== null) return;
    services.intelligence.capabilities().then((result) => { cached = result.provider === 'gemini'; setEnabled(cached); }).catch(() => undefined);
  }, []);
  return enabled;
}
