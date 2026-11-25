export type PersonRecordKind = 'qualification' | 'registration' | 'competency' | 'supervision' | 'appraisal';

export type WorkforceTabKey = 'training' | 'qualifications' | 'registration' | 'competencies' | 'reviews';

export interface CourseForm {
  code: string;
  name: string;
  description: string;
  category: string;
  validityMonths: string;
  isMandatory: boolean;
  source: string;
  externalCode: string;
  isActive: boolean;
  allStaff: boolean;
  jobTitles: string;
  departmentIds: string[];
  roleKeys: string[];
  careHomeIds: string[];
}
