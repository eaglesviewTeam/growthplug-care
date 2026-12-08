import { normaliseQuestions, type CqcDomain, type FrameworkQuestion } from '@growthplug-care/shared-types';
import type { FrameworkQuestionDto } from '../dto/cqc.dto';

/** Questions as they are stored: text and points only, with empty points left out so the rule defaults apply. */
export function questionsForStorage(questions: FrameworkQuestionDto[] | undefined): FrameworkQuestion[] | undefined {
  if (!questions) return undefined;
  return questions
    .map((question) => ({
      text: question.text.trim(),
      yesPoints: question.yesPoints ?? null,
      noPoints: question.noPoints ?? null,
      evidencePoints: question.evidencePoints ?? null,
      evidenceRequirement: question.evidenceRequirement?.trim() || null,
    }))
    .filter((question) => question.text.length > 0);
}

/** Tags trimmed, de-duplicated without regard to case, and empty ones dropped. */
export function cleanTags(tags: string[] | undefined): string[] | undefined {
  if (!tags) return undefined;
  const seen = new Set<string>();
  return tags.map((tag) => tag.trim()).filter((tag) => tag && !seen.has(tag.toLowerCase()) && seen.add(tag.toLowerCase()));
}

/** Text kept one entry per line, with blank lines and stray spaces removed. */
export function cleanLines(text: string | undefined): string | undefined {
  if (text === undefined) return undefined;
  return text.split('\n').map((line) => line.trim()).filter(Boolean).join('\n');
}

/**
 * The domain fields for a save. `domains` wins when given and its first entry becomes the main domain; a lone `domain`
 * becomes a list of one. Neither given leaves both untouched.
 */
export function domainFields(dto: { domain?: string; domains?: string[] }): { domain?: CqcDomain; domains?: CqcDomain[] } {
  if (dto.domains?.length) return { domain: dto.domains[0] as CqcDomain, domains: dto.domains as CqcDomain[] };
  if (dto.domain) return { domain: dto.domain as CqcDomain, domains: [dto.domain as CqcDomain] };
  return {};
}

/** Reads an item's domains, falling back to its main domain for rows saved before items could have several. */
export const domainsOf = (row: { domain: CqcDomain; domains: CqcDomain[] }): CqcDomain[] => (row.domains.length ? row.domains : [row.domain]);

export const questionsOf = (stored: unknown): FrameworkQuestion[] => normaliseQuestions(stored);
