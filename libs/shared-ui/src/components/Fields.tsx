'use client';

import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import { SelectMenu } from './SelectMenu';
import type {
  CheckboxFieldProps,
  FieldShellProps,
  MultiSelectFieldProps,
  RadioGroupFieldProps,
  SelectFieldProps,
  TextAreaFieldProps,
  TextFieldProps,
} from '../interfaces/ui.interface';

/** What a writing box can add beside itself, such as help from AI. An app supplies it once and every writing box gets it. */
export interface TextAreaAssistProps { label: string; value: string; onChange: (value: string) => void; fieldId: string }
export const TextAreaAssistContext = createContext<((props: TextAreaAssistProps) => ReactNode) | null>(null);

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

export function TextField({ label, value, onChange, type = 'text', hint, error, required, placeholder, autoComplete, maxLength, disabled, suggestions }: TextFieldProps) {
  const id = useId();
  const listId = `${id}-suggestions`;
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
        list={suggestions?.length ? listId : undefined}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, hint, error)}
      />
      {suggestions?.length ? <datalist id={listId}>{suggestions.map((suggestion) => <option key={suggestion} value={suggestion} />)}</datalist> : null}
    </FieldShell>
  );
}

export function SelectField({ label, value, onChange, options, placeholder, hint, error, required, disabled }: SelectFieldProps) {
  const id = useId();
  return (
    <FieldShell label={required ? `${label} *` : label} hint={hint} error={error} htmlFor={id}>
      <SelectMenu id={id} value={value} onChange={onChange} options={options} placeholder={placeholder} disabled={disabled} aria-invalid={!!error} aria-describedby={describedBy(id, hint, error)} />
    </FieldShell>
  );
}

export function TextAreaField({ label, value, onChange, hint, error, required, maxLength, rows, noAssist }: TextAreaFieldProps) {
  const id = useId();
  const assist = useContext(TextAreaAssistContext);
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
      {assist && !noAssist ? assist({ label, value, onChange, fieldId: id }) : null}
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

/**
 * A drop-down that lets the person tick several options. Chosen options show beneath it with a button to remove each,
 * so the choice stays visible when the list is closed.
 */
export function MultiSelectField({ label, options, value, onChange, placeholder = 'Select…', hint, error, disabled }: MultiSelectFieldProps) {
  const id = useId();
  const [query, setQuery] = useState('');
  const selected = options.filter((option) => value.includes(option.value));
  const needle = query.trim().toLowerCase();
  const shown = needle ? options.filter((option) => `${option.label} ${option.hint ?? ''}`.toLowerCase().includes(needle)) : options;
  const toggle = (optionValue: string) => onChange(value.includes(optionValue) ? value.filter((entry) => entry !== optionValue) : [...value, optionValue]);
  return (
    <div className="field">
      <span className="label" id={`${id}-label`}>{label}</span>
      <details className={'multiselect' + (disabled ? ' disabled' : '')} aria-disabled={disabled}>
        <summary aria-labelledby={`${id}-label`} onClick={(event) => disabled && event.preventDefault()}>
          {selected.length ? `${selected.length} selected` : placeholder}
        </summary>
        <div className="multiselect-panel">
          {options.length > 8 ? <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search…" aria-label={`Search ${label}`} /> : null}
          <div className="checks" role="group" aria-labelledby={`${id}-label`}>
            {shown.map((option) => <CheckboxField key={option.value} label={option.hint ? `${option.label} (${option.hint})` : option.label} checked={value.includes(option.value)} onChange={() => toggle(option.value)} />)}
            {!shown.length ? <span className="muted small-text">{options.length ? 'Nothing matches.' : 'Nothing to choose yet.'}</span> : null}
          </div>
        </div>
      </details>
      {selected.length ? (
        <div className="chips">
          {selected.map((option) => <button key={option.value} type="button" className="chip" aria-label={`Remove ${option.label}`} onClick={() => toggle(option.value)}>{option.label} <span aria-hidden="true">×</span></button>)}
        </div>
      ) : null}
      {hint && !error ? <span className="hint">{hint}</span> : null}
      {error ? <span className="error" role="alert">{error}</span> : null}
    </div>
  );
}

export function RadioGroupField({ label, options, value, onChange, hint }: RadioGroupFieldProps) {
  const name = useId();
  return (
    <fieldset className="radio-group">
      <legend className="label">{label}</legend>
      {options.map((option) => (
        <label key={option.value} className="check">
          <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
      {hint ? <span className="hint">{hint}</span> : null}
    </fieldset>
  );
}
