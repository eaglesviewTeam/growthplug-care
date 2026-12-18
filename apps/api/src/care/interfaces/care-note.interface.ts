export interface MaskedNote {
  text: string;
  /** Placeholder to the original wording. */
  replacements: Map<string, string>;
}
