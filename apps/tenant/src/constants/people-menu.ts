import { CalendarDays, ClipboardCheck, ClipboardList, Clock, GraduationCap, HeartPulse, LayoutGrid, Pill, Settings, Stethoscope, UserCheck, Users } from 'lucide-react';
import type { SectionMenuEntry } from '../interfaces/navigation.interface';

const CARE = { group: 'Residents and care', groupIcon: Users };
const SCHEDULE = { group: 'Schedules and shifts', groupIcon: CalendarDays };
const WORKFORCE = { group: 'Workforce and HR', groupIcon: GraduationCap };

/**
 * The People menu. Each line is one thing a person goes to do; where a line has several related pages they are the
 * tabs across the top of the page, so the sidebar stays short. The order follows "GrowthPlug Care: People (New Structure)".
 */
export const PEOPLE_MENU: SectionMenuEntry[] = [
  {
    ...CARE, label: 'Residents', icon: Users, href: '/residents', exact: true, alsoActiveFor: ['/residents/rooms', '/residents/manage', '/residents/detail', '/care/residents'], gate: '/residents',
    children: [
      { label: 'Overview', href: '/residents', exact: true },
      { label: 'Manage rooms', href: '/residents/rooms', anyOf: ['resident:assign'] },
      { label: 'Manage residents', href: '/residents/manage', alsoActiveFor: ['/residents/detail', '/care/residents'] },
    ],
  },
  {
    ...CARE, label: 'Care overview', icon: HeartPulse, href: '/care', exact: true, alsoActiveFor: ['/care/plans', '/care/daily-log', '/care/assessments'], gate: '/care',
    children: [
      { label: 'Overview', href: '/care', exact: true },
      { label: 'All care plans', href: '/care/plans', anyOf: ['clinical:view'] },
      { label: 'Daily care activities', href: '/care/daily-log', anyOf: ['clinical:view'] },
      { label: 'Assessment wording', href: '/care/assessments/wording', anyOf: ['clinical:configure'] },
    ],
  },
  {
    ...CARE, label: 'Medication', icon: Pill, href: '/care/medication/round', alsoActiveFor: ['/care/medication', '/care/medication/chart', '/care/medication/charts', '/care/medication/prn', '/care/medication/stock', '/care/medication/reviews'], gate: '/care',
    children: [
      { label: 'Medication round', href: '/care/medication/round', anyOf: ['medication:view'] },
      { label: 'MAR charts', href: '/care/medication/charts', anyOf: ['medication:view'], alsoActiveFor: ['/care/medication/chart'] },
      { label: 'PRN and topicals', href: '/care/medication/prn', anyOf: ['medication:view'] },
      { label: 'Stock and controlled drugs', href: '/care/medication/stock', anyOf: ['medication:view'] },
      { label: 'Reviews and errors', href: '/care/medication/reviews', anyOf: ['medication:view'] },
      { label: 'Medicines list', href: '/care/medication', exact: true, anyOf: ['clinical:view'] },
    ],
  },
  {
    ...CARE, label: 'Health and wellbeing', icon: Stethoscope, href: '/care/health', alsoActiveFor: ['/care/health/categories', '/care/health/appointments', '/care/health/notes', '/care/health/contacts'], gate: '/care',
    children: [
      { label: 'Observations', href: '/care/health', exact: true, anyOf: ['clinical:view'] },
      { label: 'Appointments', href: '/care/health/appointments', anyOf: ['clinical:view'] },
      { label: 'Care notes', href: '/care/health/notes', anyOf: ['clinical:view'] },
      { label: 'Family and contacts', href: '/care/health/contacts', anyOf: ['resident:view'] },
      { label: 'Reading kinds', href: '/care/health/categories', anyOf: ['clinical:configure'] },
    ],
  },
  {
    ...CARE, label: 'Staff allocation', icon: ClipboardCheck, href: '/care/assignments', alsoActiveFor: ['/care/staff-overview', '/care/daily-records', '/care/my-day', '/care/handover'], gate: '/care/handover',
    children: [
      { label: 'Overview', href: '/care/staff-overview', anyOf: ['clinical:view'] },
      { label: 'Staff assignment', href: '/care/assignments', anyOf: ['clinical:assign'] },
      { label: 'Daily records', href: '/care/daily-records', anyOf: ['clinical:view'] },
      { label: 'My activities', href: '/care/my-day', anyOf: ['clinical:create'] },
      { label: 'Handovers', href: '/care/handover', anyOf: ['clinical:view'] },
    ],
  },
  {
    ...CARE, label: 'Forms', icon: ClipboardList, href: '/care/forms', exact: true, alsoActiveFor: ['/care/forms/residents', '/care/forms/staff', '/care/forms/platform', '/care/forms/detail'], gate: '/care/forms',
    children: [
      { label: 'Company forms', href: '/care/forms', exact: true, alsoActiveFor: ['/care/forms/detail'] },
      { label: 'Assigned: residents', href: '/care/forms/residents', anyOf: ['clinical:view'] },
      { label: 'Assigned: staff', href: '/care/forms/staff', anyOf: ['clinical:view'] },
      { label: 'Platform forms', href: '/care/forms/platform', anyOf: ['clinical:view'] },
    ],
  },
  { ...CARE, label: 'Approvals', icon: UserCheck, href: '/care/approvals', alsoActiveFor: ['/care/responses'], gate: '/care/approvals' },
  {
    ...WORKFORCE, label: 'Staff records', icon: GraduationCap, href: '/workforce', exact: true, alsoActiveFor: ['/workforce/courses', '/workforce/detail', '/workforce/outstanding', '/workforce/checks', '/workforce/reviews', '/workforce/wellbeing'], gate: '/workforce',
    children: [
      { label: 'Staff directory', href: '/workforce', exact: true, alsoActiveFor: ['/workforce/detail'] },
      { label: 'Pre-employment and checks', href: '/workforce/checks', anyOf: ['workforce:view'] },
      { label: 'Supervisions and appraisals', href: '/workforce/reviews', anyOf: ['workforce:view'] },
      { label: 'Absence and wellbeing', href: '/workforce/wellbeing', anyOf: ['workforce:view'] },
      { label: 'Compliance due', href: '/workforce/outstanding', anyOf: ['workforce:view'] },
      { label: 'Training courses', href: '/workforce/courses', anyOf: ['workforce:view'] },
    ],
  },
  { ...WORKFORCE, label: 'My training', icon: GraduationCap, href: '/workforce/me', gate: '/workforce/me' },
  { ...SCHEDULE, label: 'Shift overview', icon: LayoutGrid, href: '/rota/overview', exact: true, gate: '/rota/overview' },
  {
    ...SCHEDULE, label: 'Staff schedule', icon: CalendarDays, href: '/rota', exact: true, alsoActiveFor: ['/rota/gaps', '/rota/requests'], gate: '/rota',
    children: [
      { label: 'Schedule', href: '/rota', exact: true, anyOf: ['rota:view'] },
      { label: 'Leave and requests', href: '/rota/requests', anyOf: ['rota:view'] },
      { label: 'Gaps and cover', href: '/rota/gaps', anyOf: ['rota:view'] },
    ],
  },
  {
    ...SCHEDULE, label: 'Attendance', icon: Clock, href: '/rota/attendance', alsoActiveFor: ['/rota/timesheets', '/rota/payroll'], gate: '/rota/attendance',
    children: [
      { label: 'Attendance', href: '/rota/attendance', anyOf: ['timesheet:view'] },
      { label: 'Timesheets', href: '/rota/timesheets', anyOf: ['timesheet:view'] },
      { label: 'Pay setup', href: '/rota/payroll', anyOf: ['timesheet:configure'] },
    ],
  },
  {
    ...SCHEDULE, label: 'My work', icon: UserCheck, href: '/rota/today', alsoActiveFor: ['/rota/my-schedule', '/rota/clock', '/rota/my-timesheets'], gate: '/rota/my-schedule',
    children: [
      { label: 'Today', href: '/rota/today', anyOf: ['rota:submit'] },
      { label: 'My schedule', href: '/rota/my-schedule', anyOf: ['rota:submit'] },
      { label: 'Clock in and out', href: '/rota/clock', anyOf: ['rota:submit'] },
      { label: 'My timesheets', href: '/rota/my-timesheets', anyOf: ['rota:submit'] },
    ],
  },
  { ...SCHEDULE, label: 'Schedule setup', icon: Settings, href: '/rota/setup', gate: '/rota/setup' },
];
