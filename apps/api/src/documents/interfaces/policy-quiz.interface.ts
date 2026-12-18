/** A stored question, with its answer. Only the service reads these; readers get PolicyQuizQuestionView. */
export interface StoredQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}
