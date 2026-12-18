/** What AI found when it read the lessons a person can see. Nothing is saved. */
export interface LessonTheme {
  title: string;
  summary: string;
  /** References of the lessons that show this theme, such as LL-2026-0004. */
  lessonReferences: string[];
  suggestion: string;
}

export interface LessonThemesResult {
  lessonsRead: number;
  themes: LessonTheme[];
  trends: string[];
  provider: string;
  notice: string;
}
