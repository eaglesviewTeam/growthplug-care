import { INTELLIGENCE_ENDPOINTS } from './api-endpoints.intelligence';
import { INSIGHT_ENDPOINTS } from './api-endpoints.insight';
import { BUSINESS_ENDPOINTS } from './api-endpoints.business';
import { TRANSPORT_ENDPOINTS } from './api-endpoints.transport';
import { CONTINUITY_ENDPOINTS } from './api-endpoints.continuity';
import { PROCUREMENT_ENDPOINTS } from './api-endpoints.procurement';
import { CATERING_ENDPOINTS } from './api-endpoints.catering';
import { HOUSEKEEPING_ENDPOINTS } from './api-endpoints.housekeeping';
import { MAINTENANCE_ENDPOINTS } from './api-endpoints.maintenance';
import { ASSET_ENDPOINTS } from './api-endpoints.asset';
import { CARE_ENDPOINTS } from './api-endpoints.care';
import { RESIDENT_ENDPOINTS } from './api-endpoints.resident';
import { NOTIFICATION_SETTING_ENDPOINTS } from './api-endpoints.notification-setting';
import { DATA_IMPORT_ENDPOINTS } from './api-endpoints.data-import';
import { ASSISTANT_ENDPOINTS } from './api-endpoints.assistant';
import { REPORT_ENDPOINTS } from './api-endpoints.report';
import { WORKFORCE_ENDPOINTS } from './api-endpoints.workforce';
import { DOCUMENT_ENDPOINTS } from './api-endpoints.document';
import { PLATFORM_CONTENT_ENDPOINTS } from './api-endpoints.platform-content';
import { PRODUCT_GUIDE_ENDPOINTS } from './api-endpoints.product-guide';
import { COMPLAINT_ENDPOINTS } from './api-endpoints.complaint';
import { RISK_ENDPOINTS } from './api-endpoints.risk';
import { ATTACHMENT_ENDPOINTS } from './api-endpoints.follow-up';
import { SAFEGUARDING_ENDPOINTS } from './api-endpoints.safeguarding';
import { INCIDENT_ENDPOINTS } from './api-endpoints.incident';
/** Every API path the frontends call. No hardcoded strings elsewhere. */
export const API_ENDPOINTS = {
  auth: {
    login: '/auth/login',
    mfaVerify: '/auth/mfa/verify',
    mfaEnrol: '/auth/mfa/enrol',
    mfaConfirm: '/auth/mfa/confirm',
    mfaDisable: '/auth/mfa/disable',
    invitationVerify: '/auth/invitation/verify',
    invitationAccept: '/auth/invitation/accept',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/reset-password',
    me: '/auth/me',
    logout: '/auth/logout',
    changePassword: '/auth/change-password',
    sessions: '/auth/sessions',
    session: (id: string) => `/auth/sessions/${id}`,
    otherSessions: '/auth/sessions/others',
  },
  adminAuth: { login: '/admin/auth/login', me: '/admin/auth/me' },
  adminOrganisations: {
    list: '/admin/organisations',
    status: (id: string) => `/admin/organisations/${id}/status`,
    modules: (id: string) => `/admin/organisations/${id}/modules`,
    one: (id: string) => `/admin/organisations/${id}`,
    package: (id: string) => `/admin/organisations/${id}/package`,
    resendInvitation: (id: string) => `/admin/organisations/${id}/resend-invitation`,
  },
  adminPlatform: {
    summary: '/admin/platform/summary',
    packages: '/admin/platform/packages',
    aiModels: '/admin/platform/ai-models',
    aiModelTest: '/admin/platform/ai-models/test',
    auditLogs: '/admin/platform/audit-logs',
    admins: '/admin/platform/admins',
    adminActive: (id: string) => `/admin/platform/admins/${id}/active`,
    adminResetPassword: (id: string) => `/admin/platform/admins/${id}/reset-password`,
  },
  organisation: '/organisation',
  regions: { list: '/regions', one: (id: string) => `/regions/${id}` },
  careHomes: {
    list: '/care-homes',
    one: (id: string) => `/care-homes/${id}`,
    cqcReports: (id: string) => `/care-homes/${id}/cqc-reports`,
    buddyNotes: (id: string) => `/care-homes/${id}/buddy-notes`,
    buddyNote: (id: string, noteId: string) => `/care-homes/${id}/buddy-notes/${noteId}`,
  },
  departments: { list: '/departments', one: (id: string) => `/departments/${id}` },
  roles: { list: '/roles', catalogue: '/roles/catalogue', one: (id: string) => `/roles/${id}` },
  users: {
    list: '/users',
    one: (id: string) => `/users/${id}`,
    deactivate: (id: string) => `/users/${id}/deactivate`,
    reactivate: (id: string) => `/users/${id}/reactivate`,
    resendInvitation: (id: string) => `/users/${id}/resend-invitation`,
    assignments: (id: string) => `/users/${id}/assignments`,
    avatar: (id: string) => `/users/${id}/avatar`,
    assignment: (id: string, assignmentId: string) => `/users/${id}/assignments/${assignmentId}`,
  },
  tasks: {
    list: '/tasks',
    status: (id: string) => `/tasks/${id}/status`,
    assign: (id: string) => `/tasks/${id}/assign`,
    activity: (id: string) => `/tasks/${id}/activity`,
  },
  notifications: {
    list: '/notifications',
    unreadCount: '/notifications/unread-count',
    readAll: '/notifications/read-all',
    read: (id: string) => `/notifications/${id}/read`,
  },
  evidence: {
    list: '/evidence',
    verify: (id: string) => `/evidence/${id}/verify`,
    download: (id: string) => `/evidence/${id}/download`,
    one: (id: string) => `/evidence/${id}`,
  },
  compliance: {
    categories: '/compliance/categories',
    category: (id: string) => `/compliance/categories/${id}`,
    register: '/compliance/register',
    score: '/compliance/score',
    overviewSummary: '/compliance/overview-summary',
    requirements: '/compliance/requirements',
    requirement: (id: string) => `/compliance/requirements/${id}`,
    requirementAssignments: (id: string) => `/compliance/requirements/${id}/assignments`,
    assignment: (id: string) => `/compliance/assignments/${id}`,
    reviews: (assignmentId: string) => `/compliance/assignments/${assignmentId}/reviews`,
    activity: (assignmentId: string) => `/compliance/assignments/${assignmentId}/activity`,
    reviewQueue: '/compliance/reviews',
    approve: (id: string) => `/compliance/reviews/${id}/approve`,
    returnReview: (id: string) => `/compliance/reviews/${id}/return`,
  },
  audits: {
    list: '/audits',
    one: (id: string) => `/audits/${id}`,
    cancel: (id: string) => `/audits/${id}/cancel`,
    answers: (id: string) => `/audits/${id}/answers`,
    submit: (id: string) => `/audits/${id}/submit`,
    approve: (id: string) => `/audits/${id}/approve`,
    returnAudit: (id: string) => `/audits/${id}/return`,
    retake: (id: string) => `/audits/${id}/retake`,
    scheduleNext: (id: string) => `/audits/${id}/schedule-next`,
    activity: (id: string) => `/audits/${id}/activity`,
    templates: '/audits/templates',
    template: (id: string) => `/audits/templates/${id}`,
    publishTemplate: (id: string) => `/audits/templates/${id}/publish`,
    templateVersion: (id: string) => `/audits/templates/${id}/new-version`,
    roleHolders: '/audits/role-holders',
    report: (id: string) => `/audits/${id}/report`,
  },
  actions: {
    list: '/actions',
    one: (id: string) => `/actions/${id}`,
    assign: (id: string) => `/actions/${id}/assign`,
    progress: (id: string) => `/actions/${id}/progress`,
    submit: (id: string) => `/actions/${id}/submit`,
    verify: (id: string) => `/actions/${id}/verify`,
    reject: (id: string) => `/actions/${id}/reject`,
    close: (id: string) => `/actions/${id}/close`,
    reopen: (id: string) => `/actions/${id}/reopen`,
    cancel: (id: string) => `/actions/${id}/cancel`,
    activity: (id: string) => `/actions/${id}/activity`,
    checklist: (id: string, itemId: string) => `/actions/${id}/checklist/${itemId}`,
    people: '/actions/people',
    referenceOptions: '/actions/reference-options',
    sla: '/actions/sla',
  },
  incidents: INCIDENT_ENDPOINTS,
  safeguarding: SAFEGUARDING_ENDPOINTS,
  risks: RISK_ENDPOINTS,
  attachments: ATTACHMENT_ENDPOINTS,
  complaints: COMPLAINT_ENDPOINTS,
  documents: DOCUMENT_ENDPOINTS,
  productGuide: PRODUCT_GUIDE_ENDPOINTS,
  platformContent: PLATFORM_CONTENT_ENDPOINTS,
  search: '/search',
  workforce: WORKFORCE_ENDPOINTS,
  reports: REPORT_ENDPOINTS,
  assistant: ASSISTANT_ENDPOINTS,
  imports: DATA_IMPORT_ENDPOINTS,
  notificationSettings: NOTIFICATION_SETTING_ENDPOINTS,
  residents: RESIDENT_ENDPOINTS,
  care: CARE_ENDPOINTS,
  assets: ASSET_ENDPOINTS,
  maintenance: MAINTENANCE_ENDPOINTS,
  housekeeping: HOUSEKEEPING_ENDPOINTS,
  catering: CATERING_ENDPOINTS,
  procurement: PROCUREMENT_ENDPOINTS,
  continuity: CONTINUITY_ENDPOINTS,
  transport: TRANSPORT_ENDPOINTS,
  business: BUSINESS_ENDPOINTS,
  insights: INSIGHT_ENDPOINTS,
  intelligence: INTELLIGENCE_ENDPOINTS,
  dashboard: { overview: '/dashboard/overview', group: '/dashboard/group' },
  auditLogs: '/audit-logs',
} as const;
