import * as z from 'zod';
import { POLICY_QUIZ_OPTION_COUNT } from '@growthplug-care/shared-types';

/** What the model is asked to return: the given number of questions about the policy, each with one right option. */
export const policyQuizSchema = (questionCount: number) => z.object({
  questions: z.array(z.object({
    question: z.string().describe('One clear question about what the policy says staff must do, such as "How often must hand hygiene be recorded?"'),
    options: z.array(z.string()).length(POLICY_QUIZ_OPTION_COUNT).describe('Four short answers. Exactly one is right and the others are believable but wrong.'),
    correctIndex: z.number().int().min(0).max(POLICY_QUIZ_OPTION_COUNT - 1).describe('The position, from 0, of the right option'),
    explanation: z.string().describe('One sentence saying what the policy says, so a person who got it wrong learns from it'),
  })).length(questionCount),
});

export type PolicyQuizGenerated = z.output<ReturnType<typeof policyQuizSchema>>;
