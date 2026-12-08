import { CalendarDays, ClipboardCheck, ClipboardList, Clock, FileText, GraduationCap, HeartPulse, LayoutGrid, Settings, UserCheck, Users } from 'lucide-react';
import type { SectionMenuEntry } from '../interfaces/navigation.interface';

const CARE = { group: 'Residents & care', groupIcon: Users };
const SCHEDULE = { group: 'Schedules & shifts', groupIcon: CalendarDays };
const WORKFORCE = { group: 'Workforce', groupIcon: GraduationCap };

/**
 * The People menu. Each line is one thing a person goes to do; where a line has several related pages they are the
 * tabs across the top of the page, so the sidebar stays short.
 */
export const PEOPLE_MENU: SectionMenuEntry[] = [
  { ...CARE, label: 'Residents', icon: Users, href: '/residents', alsoActiveFor: ['/care/residents'], gate: '/residents' },
  { ...CARE, label: 'Care overview', icon: HeartPulse, href: '/care', exact: true, gate: '/care' },
  { ...CARE, label: 'My residents', icon: ClipboardCheck, href: '/care/my-day', gate: '/care/my-day' },
  {
    ...CARE, label: 'Care plans', icon: FileText, href: '/care/plans', alsoActiveFor: ['/care/daily-log', '/care/handover'], gate: '/care/plans',
    children: [
      { label: 'Care plans', href: '/care/plans', anyOf: ['clinical:view'] },
      { label: 'Daily record', href: '/care/daily-log', anyOf: ['clinical:view'] },
      { label: 'Handover', href: '/care/handover', anyOf: ['clinical:view'] },
    ],
  },
  { ...CARE, label: 'Approvals', icon: UserCheck, href: '/care/approvals', alsoActiveFor: ['/care/responses'], gate: '/care/approvals' },
  {
    ...CARE, label: 'Forms & assignments', icon: ClipboardList, href: '/care/forms', alsoActiveFor: ['/care/assignments'], gate: '/care/forms',
    children: [
      { label: 'Forms', href: '/care/forms', anyOf: ['clinical:view'] },
      { label: 'Assignments', href: '/care/assignments', anyOf: ['clinical:assign'] },
    ],
  },
  { ...SCHEDULE, label: 'Overview', icon: LayoutGrid, href: '/rota/overview', exact: true, gate: '/rota/overview' },
  {
    ...SCHEDULE, label: 'Staff schedule', icon: CalendarDays, href: '/rota', exact: true, alsoActiveFor: ['/rota/gaps', '/rota/requests'], gate: '/rota',
    children: [
      { label: 'Schedule', href: '/rota', exact: true, anyOf: ['rota:view'] },
      { label: 'Gaps and cover', href: '/rota/gaps', anyOf: ['rota:view'] },
      { label: 'Leave and requests', href: '/rota/requests', anyOf: ['rota:view'] },
    ],
  },
  {
    ...SCHEDULE, label: 'Attendance & timesheets', icon: Clock, href: '/rota/attendance', alsoActiveFor: ['/rota/timesheets', '/rota/payroll'], gate: '/rota/attendance',
    children: [
      { label: 'Attendance', href: '/rota/attendance', anyOf: ['timesheet:view'] },
      { label: 'Timesheets', href: '/rota/timesheets', anyOf: ['timesheet:view'] },
      { label: 'Pay setup', href: '/rota/payroll', anyOf: ['timesheet:configure'] },
    ],
  },
  {
    ...SCHEDULE, label: 'My work', icon: UserCheck, href: '/rota/my-schedule', alsoActiveFor: ['/rota/clock', '/rota/my-timesheets'], gate: '/rota/my-schedule',
    children: [
      { label: 'My schedule', href: '/rota/my-schedule', anyOf: ['rota:submit'] },
      { label: 'Clock in and out', href: '/rota/clock', anyOf: ['rota:submit'] },
      { label: 'My timesheets', href: '/rota/my-timesheets', anyOf: ['rota:submit'] },
    ],
  },
  { ...SCHEDULE, label: 'Schedule setup', icon: Settings, href: '/rota/setup', gate: '/rota/setup' },
  { ...WORKFORCE, label: 'Workforce', icon: GraduationCap, href: '/workforce', exact: true, alsoActiveFor: ['/workforce/courses', '/workforce/detail', '/workforce/outstanding'], gate: '/workforce' },
  { ...WORKFORCE, label: 'My training', icon: GraduationCap, href: '/workforce/me', gate: '/workforce/me' },
];
