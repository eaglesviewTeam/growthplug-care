import { useCallback, useState } from 'react';
import type { FieldErrors } from './validation';

/** What a form's checks produce: a message for each field that is wrong, and false or nothing for each that is fine. */
export type FieldChecks = Record<string, string | false | null | undefined>;

export const FIX_FIELDS_MESSAGE = 'Fix the fields marked in red.';

/**
 * Keeps one error message per field so a form can show it in red under the field. `check` records every problem at once
 * and says whether the form may be sent; `clear` removes a field's message as soon as the person edits that field.
 */
export function useFieldErrors() {
  const [errors, setErrors] = useState<FieldErrors>({});

  const check = useCallback((checks: FieldChecks): boolean => {
    const found: FieldErrors = {};
    for (const [field, message] of Object.entries(checks)) if (message) found[field] = message;
    setErrors(found);
    return Object.keys(found).length === 0;
  }, []);

  const clear = useCallback((field: string) => setErrors((current) => {
    if (!(field in current)) return current;
    const { [field]: _removed, ...rest } = current;
    return rest;
  }), []);

  const reset = useCallback(() => setErrors({}), []);

  return { errors, check, clear, reset };
}
