import type { AssistantProvider, AssistantProviderInput, AssistantProviderOutput, AssistantToolRunner } from '../interfaces/assistant.interfaces';
import type {
  ToolDocumentData,
  ToolDocumentSearchData,
  ToolFindingsData,
  ToolIncidentData,
  ToolOverdueData,
  ToolRecurringData,
  ToolRequirementData,
  ToolScoreData,
} from '../interfaces/assistant-tool-data.interfaces';
import { isDraftReportRequest } from '../helpers/draft-request.helper';
import { extractKeywords } from '../helpers/keyword.helper';
import { detectIntent, leadSentences } from '../helpers/local-intent.helper';
import { unwrapUntrusted } from '../helpers/prompt.helper';

const NOTHING_FOUND = 'I could not find anything that matches. Try different words, or ask about a specific document, requirement or care home.';
const NO_ACCESS = 'That information is not available to you.';
const bullet = (lines: string[]) => lines.map((line) => `• ${line}`).join('\n');

/**
 * A fixed set of rules used when no AI key is configured. It reads the same permission-filtered
 * tools as the AI provider and writes plain templated answers, so the page stays useful and testable.
 */
export class LocalAssistantProvider implements AssistantProvider {
  readonly name = 'local' as const;
  readonly label = 'local';

  async answer({ question, tools }: AssistantProviderInput): Promise<AssistantProviderOutput> {
    const intent = detectIntent(question, isDraftReportRequest(question));
    switch (intent) {
      case 'DRAFT_REPORT': return { answer: await this.draftReport(tools) };
      case 'OVERDUE_ACTIONS': return { answer: this.overdue(await this.run<ToolOverdueData>(tools, 'listOverdueActions', {})) };
      case 'RECURRING_FINDINGS': return { answer: this.recurring(await this.run<ToolRecurringData>(tools, 'getRecurringFindings', {})) };
      case 'FINDINGS': return { answer: this.findings(await this.run<ToolFindingsData>(tools, 'listAuditFindings', {})) };
      case 'INCIDENTS': return { answer: this.incidents(await this.run<ToolIncidentData>(tools, 'getIncidentSummary', {})) };
      case 'SCORE': return { answer: this.score(await this.run<ToolScoreData>(tools, 'getComplianceScore', {})) };
      case 'REQUIREMENT': return { answer: await this.requirement(tools, question) };
      case 'SUGGEST_ACTIONS': return { answer: await this.suggestions(tools) };
      case 'SUMMARISE_DOCUMENT': return { answer: await this.summarise(tools, question) };
      default: return { answer: this.search(await this.run<ToolDocumentSearchData>(tools, 'searchDocuments', { query: question })) };
    }
  }

  private async run<T>(tools: AssistantToolRunner, name: string, input: Record<string, unknown>): Promise<T> {
    return (await tools.execute(name, input)).data as T;
  }

  private search(data: ToolDocumentSearchData): string {
    if (!data.documents.length) return `${data.note ?? NOTHING_FOUND}`;
    return `I found ${data.documents.length} published ${data.documents.length === 1 ? 'document' : 'documents'} that may help:\n${bullet(data.documents.map((hit) => `${hit.title} (${hit.reference}, version ${hit.version ?? 'n/a'}): ${unwrapUntrusted(hit.excerpt)}`))}`;
  }

  private async summarise(tools: AssistantToolRunner, question: string): Promise<string> {
    const found = await this.run<ToolDocumentSearchData>(tools, 'searchDocuments', { query: question, limit: 1 });
    const hit = found.documents[0];
    if (!hit) return found.note ?? NOTHING_FOUND;
    const document = await this.run<ToolDocumentData>(tools, 'getDocument', { reference: hit.reference });
    if (!document.text) return `${document.title} (${document.reference}) is available, but I could not read its text. ${document.note ?? ''}`.trim();
    const points = leadSentences(unwrapUntrusted(document.text), 5);
    return `${document.title} (${document.reference}, version ${document.version ?? 'n/a'}). The opening points of the document:\n${bullet(points.length ? points : [unwrapUntrusted(document.text).slice(0, 300)])}\n\nThis is a short extract, not a full summary. Open the document to read all of it.`;
  }

  private async requirement(tools: AssistantToolRunner, question: string): Promise<string> {
    const candidates = [question, ...extractKeywords(question).filter((word) => !['requirement', 'requirements', 'explain'].includes(word))];
    for (const candidate of candidates) {
      const data = await this.run<ToolRequirementData>(tools, 'getComplianceRequirement', { query: candidate });
      if (!data.error) return this.formatRequirement(data);
    }
    return 'I could not find a compliance requirement that matches. Try its reference or a word from its title.';
  }

  private formatRequirement(data: ToolRequirementData): string {
    const description = data.description ? `\n${unwrapUntrusted(data.description)}` : '';
    const evidence = data.evidenceRequired ? `\nEvidence expected: ${unwrapUntrusted(data.evidenceRequired)}` : '';
    const homes = data.homes.length ? `\nStatus by care home:\n${bullet(data.homes.map((home) => `${home.careHome}: ${home.status.replace(/_/g, ' ').toLowerCase()}${home.nextReviewDate ? `, next review ${home.nextReviewDate}` : ''}`))}` : '';
    return `${data.title} (${data.reference}). Category: ${data.category}. Reviewed ${data.frequency.toLowerCase()}; risk level ${data.riskLevel.toLowerCase()}.${description}${evidence}${homes}`;
  }

  private score(data: ToolScoreData): string {
    if (data.error) return NO_ACCESS;
    return `The compliance score is ${data.score}% across ${data.careHomes} care ${data.careHomes === 1 ? 'home' : 'homes'}. ${data.breakdown['COMPLIANT'] ?? 0} of ${data.applicable} applicable requirements are compliant; requirements that have not been assessed count against the score.`;
  }

  private findings(data: ToolFindingsData): string {
    if (data.error) return NO_ACCESS;
    if (!data.findings.length) return 'No audit findings were raised in this period.';
    const bySeverity = data.findings.reduce<Record<string, number>>((totals, finding) => ({ ...totals, [finding.severity]: (totals[finding.severity] ?? 0) + 1 }), {});
    const summary = Object.entries(bySeverity).map(([severity, number]) => `${number} ${severity.toLowerCase()}`).join(', ');
    return `${data.totalInPeriod} audit findings were raised in the last 90 days. The most recent ${data.findings.length}: ${summary}.\n${bullet(data.findings.slice(0, 10).map((finding) => `${finding.title} (${finding.reference}, ${finding.severity.toLowerCase()}, ${finding.careHome}, audit ${finding.audit})`))}`;
  }

  private recurring(data: ToolRecurringData): string {
    if (data.error) return NO_ACCESS;
    if (!data.recurring.length) return `No audit finding has been raised more than once in the last ${data.periodDays} days.`;
    return `These audit findings have been raised more than once in the last ${data.periodDays} days:\n${bullet(data.recurring.map((item) => `${item.title}: raised ${item.timesRaised} times in ${item.careHomesAffected} ${item.careHomesAffected === 1 ? 'home' : 'homes'} (latest audit ${item.mostRecentAudit})`))}`;
  }

  private overdue(data: ToolOverdueData): string {
    if (data.error) return NO_ACCESS;
    if (!data.totalOverdue) return 'There are no overdue corrective actions.';
    return `${data.totalOverdue} corrective ${data.totalOverdue === 1 ? 'action is' : 'actions are'} overdue. The longest overdue:\n${bullet(data.actions.slice(0, 10).map((action) => `${action.title} (${action.reference}, ${action.priority.toLowerCase()} priority, ${action.careHome}): ${action.daysOverdue} days overdue${action.hasOwner ? '' : ', no owner yet'}`))}`;
  }

  private incidents(data: ToolIncidentData): string {
    if (data.error) return NO_ACCESS;
    const lines: string[] = [];
    if (typeof data.incidents !== 'string') {
      const total = Object.values(data.incidents.bySeverity).reduce((sum, number) => sum + number, 0);
      lines.push(`${total} incidents in the last ${data.periodDays} days. By severity: ${Object.entries(data.incidents.bySeverity).map(([key, number]) => `${number} ${key.toLowerCase()}`).join(', ') || 'none'}. By stage: ${Object.entries(data.incidents.byStatus).map(([key, number]) => `${number} ${key.replace(/_/g, ' ').toLowerCase()}`).join(', ') || 'none'}.`);
    }
    if (typeof data.complaints !== 'string') {
      const total = Object.values(data.complaints.byStatus).reduce((sum, number) => sum + number, 0);
      lines.push(`${total} complaints received in the same period. By stage: ${Object.entries(data.complaints.byStatus).map(([key, number]) => `${number} ${key.toLowerCase()}`).join(', ') || 'none'}.`);
    }
    return `${lines.join('\n')}\nI can only show counts. Open the registers to read the records you have access to.`;
  }

  private async suggestions(tools: AssistantToolRunner): Promise<string> {
    const [recurring, overdue] = await Promise.all([this.run<ToolRecurringData>(tools, 'getRecurringFindings', {}), this.run<ToolOverdueData>(tools, 'listOverdueActions', { limit: 5 })]);
    const ideas = (recurring.recurring ?? []).slice(0, 5).map((item) => `Review why "${item.title}" keeps being raised (${item.timesRaised} times, ${item.careHomesAffected} ${item.careHomesAffected === 1 ? 'home' : 'homes'}). Find the root cause, name one owner and set a date to check it has stopped.`);
    const late = (overdue.actions ?? []).filter((action) => !action.hasOwner).slice(0, 3).map((action) => `Give ${action.reference} (${action.title}) an owner and a new due date: it is ${action.daysOverdue} days overdue.`);
    const all = [...ideas, ...late];
    if (!all.length) return 'I have no suggestions: there are no repeated findings and no overdue actions without an owner.';
    return `Suggestions only. A person must decide and raise any action in the system:\n${bullet(all)}`;
  }

  private async draftReport(tools: AssistantToolRunner): Promise<string> {
    const [score, overdue, recurring, incidents] = await Promise.all([
      this.run<ToolScoreData>(tools, 'getComplianceScore', {}),
      this.run<ToolOverdueData>(tools, 'listOverdueActions', { limit: 5 }),
      this.run<ToolRecurringData>(tools, 'getRecurringFindings', {}),
      this.run<ToolIncidentData>(tools, 'getIncidentSummary', {}),
    ]);
    return ['Position', this.score(score), 'Needs attention', this.overdue(overdue), this.recurring(recurring), 'Incidents and complaints', this.incidents(incidents), 'Suggested next steps', 'Agree an owner and date for each overdue action, and a review of each repeated finding.'].join('\n\n');
  }
}
