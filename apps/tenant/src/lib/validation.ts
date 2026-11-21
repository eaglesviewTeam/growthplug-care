export type FieldErrors = Record<string, string>;
type Rule = (value: string) => string | null;

export const rules = {
  required: (label: string): Rule => (value) => (value.trim() ? null : `${label} is required.`),
  email: (value: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) ? null : 'Enter a valid email address.'),
  password: (value: string) => (/^(?=.*[A-Za-z])(?=.*\d).{10,128}$/.test(value) ? null : 'Use at least 10 characters with a letter and a number.'),
  minLength: (length: number, label: string): Rule => (value) => (value.trim().length >= length ? null : `${label} must be at least ${length} characters.`),
};

/** Runs each field's rules in order and keeps the first message per field. */
export function validateFields(values: Record<string, string>, schema: Record<string, Rule[]>): FieldErrors {
  const errors: FieldErrors = {};
  for (const [field, fieldRules] of Object.entries(schema)) {
    for (const rule of fieldRules) {
      const message = rule(values[field] ?? '');
      if (message) {
        errors[field] = message;
        break;
      }
    }
  }
  return errors;
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
