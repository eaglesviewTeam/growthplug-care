import * as z from 'zod';
import { QUIZ_REPORT_MAX_SECTIONS } from '../constants/policy-quiz.constants';

/** What the model is asked to return for the report at the end of a quiz. */
export const policyQuizReportSchema = z.object({
  summary: z.string().describe('One or two kind, plain sentences on how the person did.'),
  sections: z.array(z.object({
    topic: z.string().describe("The part of the policy to read again, using the policy's own heading where it has one."),
    reason: z.string().describe('One short sentence on what the person missed in this part.'),
  })).max(QUIZ_REPORT_MAX_SECTIONS).describe('Empty when every answer was right.'),
});

export type PolicyQuizReportGenerated = z.output<typeof policyQuizReportSchema>;
