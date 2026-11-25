/** Who a document or training course applies to. Any matching rule includes the person; an empty audience includes nobody. */
export interface Audience {
  allStaff?: boolean;
  jobTitles?: string[];
  departmentIds?: string[];
  roleKeys?: string[];
  careHomeIds?: string[];
}

/** The facts about a person that an audience is matched against. */
export interface AudienceSubject {
  jobTitle: string | null;
  departmentId: string | null;
  roleKeys: string[];
  careHomeIds: string[];
}

const same = (left: string, right: string) => left.trim().toLowerCase() === right.trim().toLowerCase();

export function matchesAudience(audience: Audience | null | undefined, person: AudienceSubject): boolean {
  if (!audience) return false;
  if (audience.allStaff) return true;
  if (audience.jobTitles?.length && person.jobTitle && audience.jobTitles.some((title) => same(title, person.jobTitle as string))) return true;
  if (audience.departmentIds?.length && person.departmentId && audience.departmentIds.includes(person.departmentId)) return true;
  if (audience.roleKeys?.length && person.roleKeys.some((key) => audience.roleKeys?.includes(key))) return true;
  if (audience.careHomeIds?.length && person.careHomeIds.some((id) => audience.careHomeIds?.includes(id))) return true;
  return false;
}
