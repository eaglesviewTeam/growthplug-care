import * as z from 'zod';

/** What the model is asked to return after reading a set of lessons learned. */
export const LessonThemesSchema = z.object({
  themes: z.array(z.object({
    title: z.string().describe('A short name for the theme, such as "Medicines recording gaps"'),
    summary: z.string().describe('Two sentences on what keeps coming up and why it matters'),
    lessonReferences: z.array(z.string()).describe('The references of the lessons that show this theme, copied exactly'),
    suggestion: z.string().describe('One practical step the homes could take to stop it coming back'),
  })).max(6),
  trends: z.array(z.string()).max(6).describe('Short observations about change over time or between homes, only where the lessons show it'),
});
