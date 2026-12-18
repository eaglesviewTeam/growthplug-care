import type { InspectionReportAnalysis } from '@growthplug-care/shared-types';
import { AI_REVIEW_NOTICE } from '../../ai/constants/ai.constants';
import { wrapUntrusted } from '../../assistant/helpers/prompt.helper';
import { REPORT_ACTIONS_MAX, REPORT_TEXT_LIMIT } from '../constants/inspection-report.constants';
import type { InspectionReportGenerated } from '../schemas/inspection-report.schema';

export interface ReportOutcomeFacts {
  reference: string;
  inspectorBody: string;
  inspectedOn: string;
  overallRating: string;
  domainRatings: Record<string, string>;
  summary: string | null;
}

/** The facts already recorded about the outcome, and the text of any plain-text report, fenced as data. */
export function reportUserMessage(facts: ReportOutcomeFacts, text: string | null, fileCount: number): string {
  const ratings = Object.entries(facts.domainRatings).map(([key, value]) => `${key}: ${String(value).replace(/_/g, ' ').toLowerCase()}`).join('; ');
  const lines = [
    `Inspection ${facts.reference} by ${facts.inspectorBody} on ${facts.inspectedOn}. Overall rating: ${facts.overallRating.replace(/_/g, ' ').toLowerCase()}.`,
    ratings ? `Key question ratings: ${ratings}.` : '',
    facts.summary ? wrapUntrusted('recorded summary', facts.summary) : '',
    text ? wrapUntrusted('report text', text.slice(0, REPORT_TEXT_LIMIT)) : '',
    fileCount ? `${fileCount} report file${fileCount === 1 ? ' is' : 's are'} attached.` : '',
  ];
  return lines.filter(Boolean).join('\n\n');
}

/** The model's reading, with every action trimmed to a sensible size and no more than the limit. */
export function toAnalysis(generated: InspectionReportGenerated, sources: string[], provider: string): InspectionReportAnalysis {
  const clean = (value: string, limit: number) => value.trim().slice(0, limit);
  return {
    summary: clean(generated.summary, 1500),
    findings: generated.findings.map((entry) => ({ keyQuestion: entry.keyQuestion, points: entry.points.map((point) => clean(point, 400)).filter(Boolean) })).filter((entry) => entry.points.length),
    suggestedActions: generated.suggestedActions
      .filter((entry) => entry.title.trim())
      .slice(0, REPORT_ACTIONS_MAX)
      .map((entry) => ({
        title: clean(entry.title, 160),
        description: clean(entry.description, 1500),
        priority: entry.priority,
        keyQuestion: entry.keyQuestion,
        rootCause: clean(entry.rootCause, 1500),
        actionPlan: clean(entry.actionPlan, 3000),
        verificationRequirements: clean(entry.verificationRequirements, 1500),
        dueInDays: entry.dueInDays,
      })),
    sources,
    provider,
    notice: AI_REVIEW_NOTICE,
  };
}
