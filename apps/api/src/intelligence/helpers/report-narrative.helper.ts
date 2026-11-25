import type { ManagementReportSection } from '@growthplug-care/shared-types';
import { MAX_NARRATIVE_BODY, SUMMARY_HEADING } from '../constants/report.constants';

const NUMBER = /\d+(?:\.\d+)?/g;

const numbersIn = (value: string | number): string[] => String(value).match(NUMBER) ?? [];

/** Every number a narrative may legitimately quote: those in the figures, their labels and the scope text. */
export function allowedNumbers(sections: ManagementReportSection[], extraText: string[] = []): Set<string> {
  const allowed = new Set<string>();
  for (const text of extraText) numbersIn(text).forEach((number) => allowed.add(number));
  for (const section of sections) {
    numbersIn(section.heading).forEach((number) => allowed.add(number));
    for (const entry of section.figures) {
      numbersIn(entry.label).forEach((number) => allowed.add(number));
      numbersIn(entry.value).forEach((number) => allowed.add(number));
    }
  }
  return allowed;
}

/** Numbers in the text that no figure supports. The model is told not to invent numbers; this checks it. */
export function ungroundedNumbers(text: string, allowed: Set<string>): string[] {
  return numbersIn(text).filter((number) => !allowed.has(number));
}

export interface NarrativeAnswer {
  summary: string;
  sections: Array<{ heading: string; body: string }>;
}

export function validateNarrative(raw: unknown): NarrativeAnswer | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const summary = typeof value['summary'] === 'string' ? value['summary'].trim().slice(0, MAX_NARRATIVE_BODY) : '';
  if (!Array.isArray(value['sections'])) return null;
  const sections = (value['sections'] as unknown[]).flatMap((entry) => {
    const section = entry as Record<string, unknown>;
    return typeof section?.['heading'] === 'string' && typeof section['body'] === 'string' ? [{ heading: section['heading'].trim(), body: section['body'].trim().slice(0, MAX_NARRATIVE_BODY) }] : [];
  });
  return { summary, sections };
}

/**
 * Puts the model's wording into the report where every number it used is supported by the figures.
 * A section whose text quotes an unsupported number keeps the fixed template wording, and so does the summary.
 */
export function mergeNarrative(
  templateSections: ManagementReportSection[],
  templateSummaryText: string,
  answer: NarrativeAnswer | null,
  extraText: string[] = [],
): { sections: ManagementReportSection[]; usedModel: boolean } {
  const allowed = allowedNumbers(templateSections, extraText);
  let usedModel = false;
  const merged = templateSections.map((section) => {
    const candidate = answer?.sections.find((entry) => entry.heading === section.heading);
    if (!candidate?.body || ungroundedNumbers(candidate.body, allowed).length) return section;
    usedModel = true;
    return { ...section, body: candidate.body };
  });
  const aiSummary = answer?.summary && !ungroundedNumbers(answer.summary, allowed).length ? answer.summary : null;
  if (aiSummary) usedModel = true;
  return { sections: [{ heading: SUMMARY_HEADING, body: aiSummary ?? templateSummaryText, figures: [] }, ...merged], usedModel };
}

/** The template report: fixed wording with the summary first. */
export function templateReport(templateSections: ManagementReportSection[], templateSummaryText: string): ManagementReportSection[] {
  return [{ heading: SUMMARY_HEADING, body: templateSummaryText, figures: [] }, ...templateSections];
}
