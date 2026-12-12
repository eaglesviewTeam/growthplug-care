export interface CareFormRow {
  id: string;
  key: string;
  name: string;
  description: string | null;
  categoryId: string;
  category: { name: string; sortOrder: number };
  stage: string;
  stages: string[];
  approvalRequired: boolean;
  approverType: string;
  approverId: string | null;
  applicability: string;
  status: string;
  version: number;
  careHomeId: string | null;
  questionCount: number;
  draftDefinition: unknown;
  publishedDefinition: unknown;
  updatedAt: Date;
}
