/** Stands in for @ai-sdk/google under Jest, which cannot load an ES-module-only package. */
export const createGoogleGenerativeAI = () => (modelId: string) => ({ modelId });
