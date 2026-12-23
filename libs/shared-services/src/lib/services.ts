import type {
  ActionPersonRole,
  SearchResults,
  CareHomeBuddyNoteView,
  CqcTimelineView,
  ActionReferenceOption,
  ActionReferenceSourceType,
  ActionPersonView,
  ActionSlaView,
  ActivityView,
  AuditLogView,
  AuditDetail,
  AuditSummary,
  CorrectiveActionDetail,
  CorrectiveActionSummary,
  AuditTemplateSummary,
  AuditRoleHolders,
  AuditTemplateView,
  AuthenticatedProfile,
  CareHomeView,
  ComplianceAssignmentDetail,
  ComplianceCategoryView,
  ComplianceRegisterRow,
  ComplianceRequirementView,
  ComplianceReviewView,
  ComplianceOverviewSummary,
  ComplianceScore,
  DashboardFilters,
  DashboardOverview,
  GroupDashboard,
  GroupFilters,
  DepartmentView,
  EvidenceView,
  InvitationDetails,
  ListQuery,
  LoginResult,
  MfaEnrolment,
  NotificationView,
  OrganisationView,
  PlatformAdminCreated,
  AiModelSettingsView,
  AiModelTestResult,
  PlatformAdminView,
  PlatformAuditEntry,
  PlatformOrganisationDetail,
  PlatformPackageView,
  PlatformSummary,
  Paginated,
  RegionView,
  RoleView,
  SessionView,
  TaskView,
  UserView,
} from '@growthplug-care/shared-types';
import { createIncidentServices } from './services.incident';
import { createSafeguardingServices } from './services.safeguarding';
import { createRiskServices } from './services.risk';
import { createFollowUpServices } from './services.follow-up';
import { createComplimentServices, createCqcServices, createLessonServices } from './services.cqc';
import { createComplaintServices } from './services.complaint';
import { createDocumentServices } from './services.document';
import { createPlatformContentServices } from './services.platform-content';
import { createProductGuideServices } from './services.product-guide';
import { createWorkforceServices } from './services.workforce';
import { createReportServices } from './services.report';
import { createAssistantServices } from './services.assistant';
import { createDataImportServices } from './services.data-import';
import { createNotificationSettingServices } from './services.notification-setting';
import { createResidentServices } from './services.resident';
import { createCareServices } from './services.care';
import { createCareFormServices } from './services.care-form';
import { createCareJourneyServices } from './services.care-journey';
import { createCareMedicationServices } from './services.care-medication';
import { createCareHealthServices } from './services.care-health';
import { createCareDailyServices } from './services.care-daily';
import { createAttendanceServices } from './services.attendance';
import { createCareNoteServices } from './services.care-note';
import { createTimesheetServices } from './services.timesheet';
import { createRotaStaffingServices } from './services.rota-staffing';
import { createRotaServices } from './services.rota';
import { createCareApprovalServices } from './services.care-approval';
import { createAssetServices } from './services.asset';
import { createMaintenanceServices } from './services.maintenance';
import { createHousekeepingServices } from './services.housekeeping';
import { createCateringServices } from './services.catering';
import { createProcurementServices } from './services.procurement';
import { createContinuityServices } from './services.continuity';
import { createTransportServices } from './services.transport';
import { createBusinessServices } from './services.business';
import { createInsightServices } from './services.insight';
import { createIntelligenceServices } from './services.intelligence';
import { API_ENDPOINTS as E } from './api-endpoints';
import type { ApiClient } from './api-client.types';
import type { ResourceCatalogue } from './services.types';

type Payload = Record<string, unknown>;

/** One typed service object per API area, all built on the same client. */
export function createServices(api: ApiClient) {
  return {
    auth: {
      login: (email: string, password: string) => api.post<LoginResult>(E.auth.login, { email, password }),
      verifyMfa: (challengeToken: string, code: string) => api.post<LoginResult>(E.auth.mfaVerify, { challengeToken, code }),
      me: () => api.get<AuthenticatedProfile>(E.auth.me),
      updateProfile: (data: Payload) => api.patch<AuthenticatedProfile>(E.auth.me, data),
      logout: () => api.post<void>(E.auth.logout),
      verifyInvitation: (token: string) => api.post<InvitationDetails>(E.auth.invitationVerify, { token }),
      acceptInvitation: (token: string, password: string) => api.post<LoginResult>(E.auth.invitationAccept, { token, password }),
      forgotPassword: (email: string) => api.post<void>(E.auth.forgotPassword, { email }),
      resetPassword: (token: string, password: string) => api.post<void>(E.auth.resetPassword, { token, password }),
      changePassword: (currentPassword: string, newPassword: string) => api.post<void>(E.auth.changePassword, { currentPassword, newPassword }),
      sessions: () => api.get<SessionView[]>(E.auth.sessions),
      revokeSession: (id: string) => api.delete(E.auth.session(id)),
      revokeOtherSessions: () => api.delete(E.auth.otherSessions),
      beginMfa: () => api.post<MfaEnrolment>(E.auth.mfaEnrol),
      confirmMfa: (code: string) => api.post<void>(E.auth.mfaConfirm, { code }),
      disableMfa: (code: string) => api.post<void>(E.auth.mfaDisable, { code }),
    },
    platform: {
      login: (email: string, password: string) => api.post<LoginResult>(E.adminAuth.login, { email, password }),
      me: () => api.get<AuthenticatedProfile>(E.adminAuth.me),
      organisations: (query?: ListQuery) => api.get<Paginated<OrganisationView>>(E.adminOrganisations.list, query),
      createOrganisation: (data: Payload) => api.post<OrganisationView>(E.adminOrganisations.list, data),
      setOrganisationStatus: (id: string, status: string) => api.patch<OrganisationView>(E.adminOrganisations.status(id), { status }),
      setOrganisationModules: (id: string, enabledModules: string[]) => api.patch<OrganisationView>(E.adminOrganisations.modules(id), { enabledModules }),
      organisation: (id: string) => api.get<PlatformOrganisationDetail>(E.adminOrganisations.one(id)),
      setOrganisationPackage: (id: string, subscriptionPackage: string) => api.patch<OrganisationView>(E.adminOrganisations.package(id), { subscriptionPackage }),
      resendAdministratorInvitation: (id: string, userId: string) => api.post<void>(E.adminOrganisations.resendInvitation(id), { userId }),
      summary: () => api.get<PlatformSummary>(E.adminPlatform.summary),
      packages: () => api.get<PlatformPackageView[]>(E.adminPlatform.packages),
      aiModels: () => api.get<AiModelSettingsView>(E.adminPlatform.aiModels),
      setAiModels: (defaultModel: string, fastModel: string) => api.put<AiModelSettingsView>(E.adminPlatform.aiModels, { defaultModel, fastModel }),
      testAiModel: (model: string) => api.post<AiModelTestResult>(E.adminPlatform.aiModelTest, { model }),
      auditLogs: (query?: ListQuery) => api.get<Paginated<PlatformAuditEntry>>(E.adminPlatform.auditLogs, query),
      admins: (query?: ListQuery) => api.get<Paginated<PlatformAdminView>>(E.adminPlatform.admins, query),
      createAdmin: (data: Payload) => api.post<PlatformAdminCreated>(E.adminPlatform.admins, data),
      setAdminActive: (id: string, isActive: boolean) => api.patch<PlatformAdminView>(E.adminPlatform.adminActive(id), { isActive }),
      resetAdminPassword: (id: string) => api.post<PlatformAdminCreated>(E.adminPlatform.adminResetPassword(id), {}),
    },
    organisation: {
      get: () => api.get<OrganisationView>(E.organisation),
      update: (data: Payload) => api.patch<OrganisationView>(E.organisation, data),
    },
    regions: {
      list: (query?: ListQuery) => api.get<Paginated<RegionView>>(E.regions.list, query),
      create: (data: Payload) => api.post<RegionView>(E.regions.list, data),
      update: (id: string, data: Payload) => api.patch<RegionView>(E.regions.one(id), data),
      archive: (id: string) => api.delete(E.regions.one(id)),
    },
    careHomes: {
      list: (query?: ListQuery) => api.get<Paginated<CareHomeView>>(E.careHomes.list, query),
      get: (id: string) => api.get<CareHomeView>(E.careHomes.one(id)),
      create: (data: Payload) => api.post<CareHomeView>(E.careHomes.list, data),
      update: (id: string, data: Payload) => api.patch<CareHomeView>(E.careHomes.one(id), data),
      close: (id: string) => api.delete(E.careHomes.one(id)),
      cqcReports: (id: string) => api.get<CqcTimelineView>(E.careHomes.cqcReports(id)),
      buddyNotes: {
        list: (id: string) => api.get<CareHomeBuddyNoteView[]>(E.careHomes.buddyNotes(id)),
        add: (id: string, data: Payload) => api.post<CareHomeBuddyNoteView>(E.careHomes.buddyNotes(id), data),
        remove: (id: string, noteId: string) => api.delete(E.careHomes.buddyNote(id, noteId)),
      },
    },
    departments: {
      list: (query?: ListQuery) => api.get<Paginated<DepartmentView>>(E.departments.list, query),
      create: (data: Payload) => api.post<DepartmentView>(E.departments.list, data),
      update: (id: string, data: Payload) => api.patch<DepartmentView>(E.departments.one(id), data),
      archive: (id: string) => api.delete(E.departments.one(id)),
    },
    roles: {
      list: () => api.get<RoleView[]>(E.roles.list),
      catalogue: () => api.get<ResourceCatalogue>(E.roles.catalogue),
      create: (data: Payload) => api.post<RoleView>(E.roles.list, data),
      update: (id: string, data: Payload) => api.patch<RoleView>(E.roles.one(id), data),
      remove: (id: string) => api.delete(E.roles.one(id)),
    },
    users: {
      list: (query?: ListQuery) => api.get<Paginated<UserView>>(E.users.list, query),
      get: (id: string) => api.get<UserView>(E.users.one(id)),
      invite: (data: Payload) => api.post<UserView>(E.users.list, data),
      update: (id: string, data: Payload) => api.patch<UserView>(E.users.one(id), data),
      deactivate: (id: string) => api.post<UserView>(E.users.deactivate(id)),
      reactivate: (id: string) => api.post<UserView>(E.users.reactivate(id)),
      resendInvitation: (id: string) => api.post<void>(E.users.resendInvitation(id)),
      addAssignment: (id: string, data: Payload) => api.post<UserView>(E.users.assignments(id), data),
      avatar: (id: string) => api.download(E.users.avatar(id)),
      saveAvatar: (id: string, form: FormData) => api.upload<{ saved: true }>(E.users.avatar(id), form),
      removeAvatar: (id: string) => api.delete(E.users.avatar(id)),
      removeAssignment: (id: string, assignmentId: string) => api.delete<UserView>(E.users.assignment(id, assignmentId)),
    },
    tasks: {
      list: (query?: ListQuery) => api.get<Paginated<TaskView>>(E.tasks.list, query),
      create: (data: Payload) => api.post<TaskView>(E.tasks.list, data),
      setStatus: (id: string, status: string) => api.patch<TaskView>(E.tasks.status(id), { status }),
      assign: (id: string, assigneeId: string) => api.post<TaskView>(E.tasks.assign(id), { assigneeId }),
      activity: (id: string) => api.get<ActivityView[]>(E.tasks.activity(id)),
      comment: (id: string, body: string) => api.post<ActivityView[]>(E.tasks.activity(id), { body }),
    },
    notifications: {
      list: (query?: ListQuery) => api.get<Paginated<NotificationView>>(E.notifications.list, query),
      /** With a care home, counts that home's notifications plus those about everyone. */
      unreadCount: (careHomeId?: string) => api.get<{ count: number }>(E.notifications.unreadCount, careHomeId ? { careHomeId } : undefined),
      read: (id: string) => api.post<void>(E.notifications.read(id)),
      readAll: (careHomeId?: string) => api.post<void>(careHomeId ? `${E.notifications.readAll}?careHomeId=${careHomeId}` : E.notifications.readAll),
    },
    evidence: {
      list: (query?: ListQuery) => api.get<Paginated<EvidenceView>>(E.evidence.list, query),
      upload: (form: FormData) => api.upload<EvidenceView>(E.evidence.list, form),
      verify: (id: string, status: string) => api.patch<EvidenceView>(E.evidence.verify(id), { status }),
      download: (id: string) => api.download(E.evidence.download(id)),
      remove: (id: string) => api.delete(E.evidence.one(id)),
    },
    compliance: {
      categories: () => api.get<ComplianceCategoryView[]>(E.compliance.categories),
      createCategory: (name: string) => api.post<ComplianceCategoryView>(E.compliance.categories, { name }),
      updateCategory: (id: string, data: Payload) => api.patch<ComplianceCategoryView>(E.compliance.category(id), data),
      register: (query?: ListQuery) => api.get<Paginated<ComplianceRegisterRow>>(E.compliance.register, query),
      score: (query?: DashboardFilters & { categoryId?: string }) => api.get<ComplianceScore>(E.compliance.score, query),
      overviewSummary: (query?: { careHomeId?: string }) => api.get<ComplianceOverviewSummary>(E.compliance.overviewSummary, query),
      createRequirement: (data: Payload) => api.post<ComplianceRequirementView>(E.compliance.requirements, data),
      requirement: (id: string) => api.get<ComplianceRequirementView>(E.compliance.requirement(id)),
      updateRequirement: (id: string, data: Payload) => api.patch<ComplianceRequirementView>(E.compliance.requirement(id), data),
      addAssignments: (id: string, data: Payload) => api.post<ComplianceRequirementView>(E.compliance.requirementAssignments(id), data),
      assignment: (id: string) => api.get<ComplianceAssignmentDetail>(E.compliance.assignment(id)),
      updateAssignment: (id: string, data: Payload) => api.patch<ComplianceRequirementView>(E.compliance.assignment(id), data),
      submitReview: (assignmentId: string, data: Payload) => api.post<ComplianceReviewView>(E.compliance.reviews(assignmentId), data),
      activity: (assignmentId: string) => api.get<ActivityView[]>(E.compliance.activity(assignmentId)),
      comment: (assignmentId: string, body: string) => api.post<ActivityView[]>(E.compliance.activity(assignmentId), { body }),
      reviewQueue: (query?: ListQuery) => api.get<Paginated<ComplianceReviewView>>(E.compliance.reviewQueue, query),
      approve: (id: string, comments?: string) => api.post<ComplianceReviewView>(E.compliance.approve(id), { comments }),
      returnReview: (id: string, comments: string) => api.post<ComplianceReviewView>(E.compliance.returnReview(id), { comments }),
    },
    actions: {
      list: (query?: ListQuery) => api.get<Paginated<CorrectiveActionSummary>>(E.actions.list, query),
      get: (id: string) => api.get<CorrectiveActionDetail>(E.actions.one(id)),
      create: (data: Payload) => api.post<CorrectiveActionDetail>(E.actions.list, data),
      update: (id: string, data: Payload) => api.patch<CorrectiveActionDetail>(E.actions.one(id), data),
      assign: (id: string, data: Payload) => api.post<CorrectiveActionDetail>(E.actions.assign(id), data),
      recordProgress: (id: string, note: string, progress?: number) => api.post<CorrectiveActionDetail>(E.actions.progress(id), { note, progress }),
      submit: (id: string, notes: string) => api.post<CorrectiveActionDetail>(E.actions.submit(id), { notes }),
      verify: (id: string, comments?: string, close?: boolean) => api.post<CorrectiveActionDetail>(E.actions.verify(id), { comments, close }),
      reject: (id: string, comments: string) => api.post<CorrectiveActionDetail>(E.actions.reject(id), { comments }),
      close: (id: string, comments?: string) => api.post<CorrectiveActionDetail>(E.actions.close(id), { comments }),
      reopen: (id: string, reason: string, dueDate?: string) => api.post<CorrectiveActionDetail>(E.actions.reopen(id), { reason, dueDate }),
      cancel: (id: string, reason: string) => api.post<CorrectiveActionDetail>(E.actions.cancel(id), { reason }),
      activity: (id: string) => api.get<ActivityView[]>(E.actions.activity(id)),
      comment: (id: string, body: string) => api.post<ActivityView[]>(E.actions.activity(id), { body }),
      tickChecklist: (id: string, itemId: string, completed: boolean) => api.post<CorrectiveActionDetail>(E.actions.checklist(id, itemId), { completed }),
      referenceOptions: (careHomeId: string, sourceType: ActionReferenceSourceType) => api.get<ActionReferenceOption[]>(E.actions.referenceOptions, { careHomeId, sourceType }),
      people: (careHomeId: string, role: ActionPersonRole) => api.get<ActionPersonView[]>(E.actions.people, { careHomeId, role }),
      sla: () => api.get<ActionSlaView>(E.actions.sla),
      saveSla: (rules: Array<{ riskLevel: string; days: number }>) => api.put<ActionSlaView>(E.actions.sla, { rules }),
    },
    audits: {
      list: (query?: ListQuery) => api.get<Paginated<AuditSummary>>(E.audits.list, query),
      get: (id: string) => api.get<AuditDetail>(E.audits.one(id)),
      schedule: (data: Payload) => api.post<AuditSummary[]>(E.audits.list, data),
      update: (id: string, data: Payload) => api.patch<AuditDetail>(E.audits.one(id), data),
      cancel: (id: string, reason: string) => api.post<AuditDetail>(E.audits.cancel(id), { reason }),
      saveAnswers: (id: string, answers: Payload[]) => api.put<AuditDetail>(E.audits.answers(id), { answers }),
      submit: (id: string, answers: Payload[]) => api.post<AuditDetail>(E.audits.submit(id), { answers }),
      approve: (id: string, comments?: string) => api.post<AuditDetail>(E.audits.approve(id), { comments }),
      returnAudit: (id: string, comments: string) => api.post<AuditDetail>(E.audits.returnAudit(id), { comments }),
      activity: (id: string) => api.get<ActivityView[]>(E.audits.activity(id)),
      comment: (id: string, body: string) => api.post<ActivityView[]>(E.audits.activity(id), { body }),
      templates: (query?: ListQuery) => api.get<Paginated<AuditTemplateSummary>>(E.audits.templates, query),
      template: (id: string) => api.get<AuditTemplateView>(E.audits.template(id)),
      createTemplate: (data: Payload) => api.post<AuditTemplateView>(E.audits.templates, data),
      updateTemplate: (id: string, data: Payload) => api.put<AuditTemplateView>(E.audits.template(id), data),
      publishTemplate: (id: string) => api.post<AuditTemplateView>(E.audits.publishTemplate(id)),
      newTemplateVersion: (id: string) => api.post<AuditTemplateView>(E.audits.templateVersion(id)),
      archiveTemplate: (id: string) => api.delete(E.audits.template(id)),
      roleHolders: (roleId: string, careHomeIds: string[]) => api.get<AuditRoleHolders[]>(E.audits.roleHolders, { roleId, careHomeIds: careHomeIds.join(',') }),
      report: (id: string) => api.download(E.audits.report(id)),
      retake: (id: string, data: Payload) => api.post<AuditDetail>(E.audits.retake(id), data),
      scheduleNext: (id: string, data: Payload) => api.post<AuditDetail>(E.audits.scheduleNext(id), data),
    },
    incidents: createIncidentServices(api),
    safeguarding: createSafeguardingServices(api),
    risks: createRiskServices(api),
    followUp: createFollowUpServices(api),
    cqc: createCqcServices(api),
    compliments: createComplimentServices(api),
    lessons: createLessonServices(api),
    complaints: createComplaintServices(api),
    documents: createDocumentServices(api),
    productGuide: createProductGuideServices(api),
    platformContent: createPlatformContentServices(api),
    search: { find: (q: string) => api.get<SearchResults>(E.search, { q }) },
    workforce: createWorkforceServices(api),
    reports: createReportServices(api),
    assistant: createAssistantServices(api),
    imports: createDataImportServices(api),
    notificationSettings: createNotificationSettingServices(api),
    residents: createResidentServices(api),
    care: createCareServices(api),
    careForms: createCareFormServices(api),
    careJourney: createCareJourneyServices(api),
    careMedication: createCareMedicationServices(api),
    careHealth: createCareHealthServices(api),
    careDaily: createCareDailyServices(api),
    attendance: createAttendanceServices(api),
    careNotes: createCareNoteServices(api),
    timesheets: createTimesheetServices(api),
    rotaStaffing: createRotaStaffingServices(api),
    rota: createRotaServices(api),
    careApprovals: createCareApprovalServices(api),
    assets: createAssetServices(api),
    maintenance: createMaintenanceServices(api),
    housekeeping: createHousekeepingServices(api),
    catering: createCateringServices(api),
    procurement: createProcurementServices(api),
    continuity: createContinuityServices(api),
    transport: createTransportServices(api),
    business: createBusinessServices(api),
    insights: createInsightServices(api),
    intelligence: createIntelligenceServices(api),
    dashboard: {
      overview: (filters?: DashboardFilters) => api.get<DashboardOverview>(E.dashboard.overview, filters),
      group: (filters?: GroupFilters) => api.get<GroupDashboard>(E.dashboard.group, filters),
    },
    auditLogs: {
      list: (query?: ListQuery) => api.get<Paginated<AuditLogView>>(E.auditLogs, query),
    },
  };
}

export type Services = ReturnType<typeof createServices>;
