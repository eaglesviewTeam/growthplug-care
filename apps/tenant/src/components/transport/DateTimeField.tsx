'use client';

import { useId } from 'react';

interface DateTimeFieldProps {
  label: string;
  /** `YYYY-MM-DDTHH:mm` in the person's own time, as the browser gives it. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  required?: boolean;
}

/** A date and time in one control, with the same look as the other form fields. */
export function DateTimeField({ label, value, onChange, error, hint, required }: DateTimeFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{required ? `${label} *` : label}</label>
      <input id={id} type="datetime-local" value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} />
      {hint && !error ? <span className="hint" id={`${id}-hint`}>{hint}</span> : null}
      {error ? <span className="error" role="alert" id={`${id}-error`}>{error}</span> : null}
    </div>
  );
}

/** Turns the control's value into the ISO time the API expects. */
export const toIsoFromLocal = (value: string): string => new Date(value).toISOString();

/** The control's value for a time in the future, rounded to the next whole hour. */
export function defaultDeparture(hoursAhead = 24): string {
  const date = new Date(Date.now() + hoursAhead * 3_600_000);
  date.setMinutes(0, 0, 0);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
