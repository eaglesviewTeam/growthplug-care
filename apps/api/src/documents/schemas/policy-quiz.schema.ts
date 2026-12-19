import * as z from 'zod';
import { POLICY_QUIZ_MAX_OPTIONS, POLICY_QUIZ_QUESTION_TYPES } from '@growthplug-care/shared-types';

/** What the model is asked to return: the given number of questions about the policy, of mixed kinds. */
export const policyQuizSchema = (questionCount: number) => z.object({
  questions: z.array(z.object({
    type: z.enum(POLICY_QUIZ_QUESTION_TYPES).describe('SINGLE: one right option. MULTIPLE: two or more options are right ("choose all that apply"). YES_NO: a statement answered Yes or No. TEXT: the reader types a short answer of one to four words or a number.'),
    question: z.string().describe('One clear question about what the policy says staff must do, such as "How often must hand hygiene be recorded?"'),
    options: z.array(z.string()).max(POLICY_QUIZ_MAX_OPTIONS).describe('SINGLE: three to five short answers, believable but wrong except the right one. MULTIPLE: four or five short answers where two or three are right. YES_NO and TEXT: an empty list.'),
    correctIndexes: z.array(z.number().int().min(0).max(POLICY_QUIZ_MAX_OPTIONS - 1)).describe('Positions, from 0, of the right options. SINGLE: one position. MULTIPLE: two or more. YES_NO: 0 for Yes or 1 for No. TEXT: an empty list.'),
    acceptedAnswers: z.array(z.string()).describe('TEXT only: one to three ways of writing the right answer, each as short as possible, for example ["weekly", "once a week"]. Otherwise an empty list.'),
    explanation: z.string().describe('One sentence saying what the policy says, so a person who got it wrong learns from it'),
  })).length(questionCount),
});

export type PolicyQuizGenerated = z.output<ReturnType<typeof policyQuizSchema>>;
