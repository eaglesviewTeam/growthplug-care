import * as z from 'zod';
import { CQC_DOMAINS, RISK_LEVELS } from '@growthplug-care/shared-types';
import { REPORT_ACTIONS_MAX } from '../constants/inspection-report.constants';

const keyQuestion = z.enum(CQC_DOMAINS).nullable().describe('The CQC key question this belongs to, or null');

/** What the model is asked to return after reading an inspection report. */
export const InspectionReportSchema = z.object({
  summary: z.string().describe('Three or four sentences: the overall result and the main things to fix'),
  findings: z.array(z.object({
    keyQuestion,
    points: z.array(z.string()).describe('What the report says under this key question, one short sentence each'),
  })).max(10),
  suggestedActions: z.array(z.object({
    title: z.string().describe('A short action title that starts with a verb, such as "Fix the medicines recording gaps"'),
    description: z.string().describe('What the report found and why it matters'),
    priority: z.enum(RISK_LEVELS),
    keyQuestion,
    rootCause: z.string().describe('The likely reason this happened, as far as the report says; empty if it does not say'),
    actionPlan: z.string().describe('The steps to put it right, one step per line'),
    verificationRequirements: z.string().describe('How a manager can check it is fixed, one check per line'),
    dueInDays: z.number().int().min(1).max(180).describe('Days from today by which it should be finished'),
  })).max(REPORT_ACTIONS_MAX),
});

export type InspectionReportGenerated = z.output<typeof InspectionReportSchema>;
