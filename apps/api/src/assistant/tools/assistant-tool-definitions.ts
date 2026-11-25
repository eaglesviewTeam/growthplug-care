import type { AssistantToolDefinition } from '../interfaces/assistant.interfaces';

const noExtra = { additionalProperties: false } as const;

/** What the model is told it can ask for. Names are the keys the runner dispatches on. */
export const ASSISTANT_TOOL_DEFINITIONS: AssistantToolDefinition[] = [
  {
    name: 'searchDocuments',
    description: 'Search the published policies, procedures and other documents the person is allowed to read. Returns matching documents with a short excerpt each. Use it to find which document covers a topic.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Words to look for, for example "medication errors".' }, limit: { type: 'integer', description: 'How many documents to return (1 to 10).' } }, required: ['query'], ...noExtra },
  },
  {
    name: 'getDocument',
    description: 'Read the current published version of one document, by its reference code, so it can be summarised or quoted.',
    inputSchema: { type: 'object', properties: { reference: { type: 'string', description: 'The document reference, for example POL-2026-0004.' } }, required: ['reference'], ...noExtra },
  },
  {
    name: 'getComplianceRequirement',
    description: 'Look up a recorded compliance requirement by reference or title, with its status in each care home the person can see.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'A requirement reference or words from its title.' } }, required: ['query'], ...noExtra },
  },
  {
    name: 'getComplianceScore',
    description: 'The overall compliance score and the count of requirements by status, for the care homes the person can see.',
    inputSchema: { type: 'object', properties: {}, required: [], ...noExtra },
  },
  {
    name: 'listAuditFindings',
    description: 'Audit findings raised in approved audits, most recent first, with the audit they came from.',
    inputSchema: { type: 'object', properties: { sinceDays: { type: 'integer', description: 'Look back this many days (default 90).' }, severity: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] } }, required: [], ...noExtra },
  },
  {
    name: 'getRecurringFindings',
    description: 'Audit findings on the same audit question that have been raised more than once, with how often and in how many homes.',
    inputSchema: { type: 'object', properties: { sinceDays: { type: 'integer', description: 'Look back this many days (default 365).' } }, required: [], ...noExtra },
  },
  {
    name: 'listOverdueActions',
    description: 'Corrective actions that are past their due date and not yet done, most overdue first.',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', description: 'How many actions to return (1 to 25).' } }, required: [], ...noExtra },
  },
  {
    name: 'getIncidentSummary',
    description: 'Counts only: incidents by status, severity and category, and complaints by status. No descriptions or names are available.',
    inputSchema: { type: 'object', properties: { sinceDays: { type: 'integer', description: 'Look back this many days (default 90).' } }, required: [], ...noExtra },
  },
];
