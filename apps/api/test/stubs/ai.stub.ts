/** Stands in for the `ai` package under Jest, which cannot load an ES-module-only package. Calls fail as an unreachable provider would. */
export const generateText = (): Promise<never> => Promise.reject(new Error('AI is not available in tests.'));
export const generateObject = (): Promise<never> => Promise.reject(new Error('AI is not available in tests.'));
export const tool = <Value>(definition: Value): Value => definition;
export const jsonSchema = <Value>(schema: Value): Value => schema;
export const stepCountIs = (count: number): number => count;
export type LanguageModel = unknown;
