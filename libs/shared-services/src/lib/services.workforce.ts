import type {
  CompetencyView,
  ListQuery,
  MyTraining,
  Paginated,
  QualificationView,
  RegistrationView,
  StaffCheckRow,
  StaffWellbeingRow,
  StaffReviewView,
  TrainingCourseView,
  TrainingRecordView,
  TrainingSyncResult,
  OutstandingRow,
  WorkforceDetail,
  WorkforceRow,
  WorkforceStats,
  WorkforceSummary,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { WORKFORCE_ENDPOINTS as E } from './api-endpoints.workforce';

type Payload = Record<string, unknown>;

/** Typed calls for the workforce compliance register. */
export function createWorkforceServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<WorkforceRow>>(E.list, query),
    me: () => api.get<MyTraining>(E.me),
    checks: (query?: ListQuery) => api.get<Paginated<StaffCheckRow>>(E.checks, query),
    saveCheck: (userId: string, checkType: string, data: Payload) => api.put<StaffCheckRow>(E.check(userId, checkType), data),
    wellbeing: (careHomeId?: string) => api.get<StaffWellbeingRow[]>(E.wellbeing, careHomeId ? { careHomeId } : undefined),
    outstanding: (query?: ListQuery) => api.get<Paginated<OutstandingRow>>(E.outstanding, query),
    summary: (query?: ListQuery) => api.get<WorkforceSummary>(E.summary, query),
    stats: () => api.get<WorkforceStats>(E.stats),
    sync: () => api.post<TrainingSyncResult>(E.sync),
    person: (userId: string) => api.get<WorkforceDetail>(E.person(userId)),
    courses: (query?: ListQuery) => api.get<Paginated<TrainingCourseView>>(E.courses, query),
    createCourse: (data: Payload) => api.post<TrainingCourseView>(E.courses, data),
    updateCourse: (id: string, data: Payload) => api.put<TrainingCourseView>(E.course(id), data),
    removeCourse: (id: string) => api.delete(E.course(id)),
    recordTraining: (data: Payload) => api.post<TrainingRecordView>(E.trainingRecords, data),
    recordTrainingForMany: (data: Payload) => api.post<{ recorded: number }>(E.bulkTrainingRecords, data),
    attachCertificate: (id: string, evidenceId: string) => api.post<TrainingRecordView>(E.trainingCertificate(id), { evidenceId }),
    removeTrainingRecord: (id: string) => api.delete(E.trainingRecord(id)),
    addQualification: (userId: string, data: Payload) => api.post<QualificationView>(E.qualifications(userId), data),
    removeQualification: (userId: string, id: string) => api.delete(E.qualification(userId, id)),
    addRegistration: (userId: string, data: Payload) => api.post<RegistrationView>(E.registrations(userId), data),
    updateRegistration: (userId: string, id: string, data: Payload) => api.patch<RegistrationView>(E.registration(userId, id), data),
    removeRegistration: (userId: string, id: string) => api.delete(E.registration(userId, id)),
    addCompetency: (userId: string, data: Payload) => api.post<CompetencyView>(E.competencies(userId), data),
    removeCompetency: (userId: string, id: string) => api.delete(E.competency(userId, id)),
    addReview: (userId: string, data: Payload) => api.post<StaffReviewView>(E.reviews(userId), data),
    removeReview: (userId: string, id: string) => api.delete(E.review(userId, id)),
  };
}
