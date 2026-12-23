'use client';

import { useEffect, useState } from 'react';
import { formatClock } from '../../lib/format-duration';

/** Counts up from the seconds already used. Stops when `running` turns false. */
export function PolicyQuizTimer({ startSeconds, running }: { startSeconds: number; running: boolean }) {
  const [seconds, setSeconds] = useState(startSeconds);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((current) => current + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  // Not announced every second: a screen reader would never stop talking.
  return <span className="small-text" role="timer" aria-live="off" aria-label="Time spent on the quiz">⏱ {formatClock(seconds)}</span>;
}
