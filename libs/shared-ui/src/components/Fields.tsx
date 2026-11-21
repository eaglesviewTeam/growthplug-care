'use client';

import { useId } from 'react';
import type {
  CheckboxFieldProps,
  FieldShellProps,
  SelectFieldProps,
  TextAreaFieldProps,
  TextFieldProps,
} from '../interfaces/ui.interface';

function FieldShell({ label, hint, error, htmlFor, children }: FieldShellProps) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && !error ? <span className="hint" id={`${htmlFor}-hint`}>{hint}</span> : null}
      {error ? <span className="error" role="alert" id={`${htmlFor}-error`}>{error}</span> : null}
    </div>
  );
}

const describedBy = (id: string, hint?: string, error?: string) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

export function TextField({ label, value, onChange, type = 'text', hint, error, required, placeholder, autoComplete, maxLength, disabled }: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell label={required ? `${label} *` : label} hint={hint} error={error} htmlFor={id}>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        maxLength={maxLength}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, hint, error)}
      />
    </FieldShell>
  );
}

export function SelectField({ label, value, onChange, options, placeholder, hint, error, required, disabled }: SelectFieldProps) {
  const id = useId();
  return (
    <FieldShell label={required ? `${label} *` : label} hint={hint} error={error} htmlFor={id}>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, hint, error)}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </FieldShell>
  );
}

export function TextAreaField({ label, value, onChange, hint, error, required, maxLength, rows }: TextAreaFieldProps) {
  const id = useId();
  return (
    <FieldShell label={required ? `${label} *` : label} hint={hint} error={error} htmlFor={id}>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        rows={rows}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, hint, error)}
      />
    </FieldShell>
  );
}

export function CheckboxField({ label, checked, onChange, disabled }: CheckboxFieldProps) {
  const id = useId();
  return (
    <div className="check">
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}
