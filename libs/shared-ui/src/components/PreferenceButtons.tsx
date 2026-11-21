'use client';

import { useEffect } from 'react';
import { applyStoredPreferences, cycleTheme, toggleLargeText } from '../lib/preferences';

/** Applies saved theme and text size once, before the user can notice a flash. */
export function PreferencesBootstrap() {
  useEffect(() => applyStoredPreferences(), []);
  return null;
}

export function LargeTextButton() {
  return (
    <button type="button" className="btn" onClick={toggleLargeText} title="Larger text" aria-label="Toggle larger text">Aa</button>
  );
}

export function ThemeButton() {
  return (
    <button type="button" className="btn" onClick={cycleTheme} title="Light or dark" aria-label="Switch between light and dark">◐</button>
  );
}
