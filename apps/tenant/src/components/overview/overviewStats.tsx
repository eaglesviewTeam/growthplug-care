import type { ReactNode } from 'react';
import {
  Award, CalendarClock, CalendarDays, CircleAlert, CircleCheck, ClipboardCheck, Clock, FileSignature, FileText, GraduationCap,
  Lightbulb, ListChecks, MessageSquare, ShoppingCart, Search, ShieldAlert, TriangleAlert, Truck, Users, UsersRound,
  Utensils, Wrench, Zap, Sparkles, Timer,
} from 'lucide-react';
import type { DashboardOverview } from '@growthplug-care/shared-types';

export type StatTone = 'g' | 'a' | 'r' | 'b';
export type Stat = { label: string; value: string | number; tone?: StatTone; detail: string; href: string; icon: ReactNode };
export type StatGroup = { title: string; icon: ReactNode; viewAll: string; stats: Stat[] };

const icon = (Icon: typeof Clock) => <Icon aria-hidden="true" size={20} />;

export function buildStatGroups(data: DashboardOverview): StatGroup[] {
  const { compliance, tasks, audits, actions, incidents, safeguarding, risks, complaints, policies, workforce, operations } = data;
  const ops = operations;

  const quality: Stat[] = [];
  if (compliance) {
    quality.push({ label: 'Not assessed yet', value: compliance.breakdown.NOT_ASSESSED, tone: compliance.breakdown.NOT_ASSESSED ? 'a' : 'g', detail: 'No review on record', href: '/compliance/?status=NOT_ASSESSED', icon: icon(FileText) });
    quality.push({ label: 'Waiting for approval', value: compliance.awaitingApproval, tone: compliance.awaitingApproval ? 'b' : undefined, detail: 'Submitted reviews', href: '/compliance/?awaitingApproval=true', icon: icon(Clock) });
  }
  if (audits) quality.push({ label: 'Overdue audits', value: audits.overdue, tone: audits.overdue ? 'a' : 'g', detail: 'Past their due date', href: '/audits/?overdue=true', icon: icon(CalendarDays) });
  if (policies) quality.push({ label: 'Policies acknowledged', value: policies.completionPercent + '%', tone: policies.overdue ? 'r' : policies.outstanding ? 'a' : 'g', detail: policies.total ? policies.outstanding + ' outstanding · ' + policies.overdue + ' overdue' : 'Nothing to acknowledge yet', href: '/documents/acknowledgements/', icon: icon(CircleCheck) });
  if (workforce) quality.push({ label: 'Training in date', value: workforce.compliancePercent + '%', tone: workforce.expired || workforce.missing ? 'r' : workforce.expiring ? 'a' : 'g', detail: workforce.requiredCount ? workforce.expired + ' expired · ' + workforce.expiring + ' expiring · ' + workforce.missing + ' missing' : 'No training is required yet', href: '/workforce/outstanding/', icon: icon(GraduationCap) });
  if (ops?.care) quality.push({ label: 'Care reviews overdue', value: ops.care.reviewsOverdue, tone: ops.care.reviewsOverdue ? 'r' : 'g', detail: ops.care.flaggedObservations + ' flagged observations', href: '/care/', icon: icon(CalendarClock) });
  if (audits) quality.push({ label: 'Audits to review', value: audits.awaitingReview, tone: audits.awaitingReview ? 'b' : undefined, detail: audits.failed + ' failed · ' + audits.openFindings + ' findings', href: '/audits/?status=SUBMITTED', icon: icon(Search) });

  const safety: Stat[] = [];
  if (risks) {
    safety.push({ label: 'Critical risks', value: risks.critical, tone: risks.critical ? 'r' : 'g', detail: risks.reviewsOverdue + ' reviews overdue', href: '/risks/?band=CRITICAL', icon: icon(CircleAlert) });
    safety.push({ label: 'High risks', value: risks.high, tone: risks.high ? 'a' : 'g', detail: risks.open + ' open risks in total', href: '/risks/?band=HIGH', icon: icon(TriangleAlert) });
  }
  if (incidents) safety.push({ label: 'Open incidents', value: incidents.open, tone: incidents.critical ? 'r' : incidents.awaitingTriage ? 'a' : 'g', detail: incidents.awaitingTriage + ' to triage · ' + incidents.critical + ' critical', href: '/incidents/', icon: icon(Zap) });
  if (safeguarding) safety.push({ label: 'Open safeguarding', value: safeguarding.open, tone: safeguarding.awaitingAssignment ? 'a' : 'g', detail: safeguarding.awaitingAssignment + ' need a lead · ' + safeguarding.referralsPending + ' referrals pending', href: '/safeguarding/', icon: icon(UsersRound) });
  if (complaints) safety.push({ label: 'Open complaints', value: complaints.open, tone: complaints.overdue ? 'r' : complaints.dueSoon ? 'a' : 'g', detail: complaints.overdue + ' overdue · ' + complaints.dueSoon + ' due soon', href: '/complaints/', icon: icon(MessageSquare) });
  if (ops?.continuity) safety.push({ label: 'Preparedness checks overdue', value: ops.continuity.checksOverdue, tone: ops.continuity.checksOverdue ? 'a' : 'g', detail: ops.continuity.plansNeverTested + ' plans never tested', href: '/continuity/', icon: icon(ClipboardCheck) });

  const work: Stat[] = [];
  if (actions) {
    work.push({ label: 'Overdue actions', value: actions.overdue, tone: actions.overdue ? 'r' : 'g', detail: actions.open + ' open · ' + actions.highPriority + ' high priority', href: '/actions/?overdue=true', icon: icon(Timer) });
    work.push({ label: 'Actions to verify', value: actions.awaitingVerification, tone: actions.awaitingVerification ? 'b' : undefined, detail: actions.dueToday + ' due today · ' + actions.completed + ' completed', href: '/actions/?status=SUBMITTED', icon: icon(Award) });
  }
  if (ops?.maintenance) work.push({ label: 'Open work orders', value: ops.maintenance.open, tone: ops.maintenance.overdue ? 'r' : undefined, detail: ops.maintenance.overdue + ' overdue · ' + ops.maintenance.highPriorityOpen + ' urgent', href: '/maintenance/', icon: icon(Wrench) });
  if (ops?.housekeeping) work.push({ label: 'Cleaning checks overdue', value: ops.housekeeping.checksOverdue, tone: ops.housekeeping.activeOutbreaks ? 'r' : ops.housekeeping.checksOverdue ? 'a' : 'g', detail: ops.housekeeping.activeOutbreaks + ' active outbreaks', href: '/housekeeping/', icon: icon(Sparkles) });
  if (ops?.catering) work.push({ label: 'Special diets', value: ops.catering.specialDiets, tone: ops.catering.allergenConflicts ? 'r' : undefined, detail: ops.catering.allergenConflicts + ' allergen conflicts · ' + ops.catering.missingChecksToday + ' kitchen checks missing', href: '/catering/', icon: icon(Utensils) });
  if (ops?.residents) work.push({ label: 'Occupancy', value: ops.residents.occupancyPercent + '%', detail: ops.residents.availableBeds + ' beds free · ' + ops.residents.enquiries + ' enquiries', href: '/residents/', icon: icon(Users) });

  const admin: Stat[] = [];
  if (ops?.business) admin.push({ label: 'Contracts expiring', value: ops.business.contractsExpiring, tone: ops.business.contractsExpiring ? 'a' : 'g', detail: ops.business.overBudgetCategories + ' budget lines over', href: '/business/', icon: icon(FileSignature) });
  if (ops?.transport) admin.push({ label: 'Vehicle compliance issues', value: ops.transport.complianceIssues, tone: ops.transport.complianceIssues ? 'a' : 'g', detail: ops.transport.bookingsToday + ' trips today', href: '/transport/', icon: icon(Truck) });
  if (ops?.procurement) admin.push({ label: 'Purchases to approve', value: ops.procurement.pendingApprovals, tone: ops.procurement.pendingApprovals ? 'b' : undefined, detail: ops.procurement.openOrders + ' open orders', href: '/procurement/', icon: icon(ShoppingCart) });
  if (ops?.insights) admin.push({ label: 'New insights', value: ops.insights.newInsights, tone: ops.insights.critical ? 'r' : undefined, detail: ops.insights.critical + ' critical · ' + ops.insights.high + ' high', href: '/insights/', icon: icon(Lightbulb) });
  admin.push({ label: 'My tasks', value: tasks.open, tone: tasks.overdue ? 'r' : undefined, detail: tasks.overdue ? tasks.overdue + ' overdue · ' + tasks.dueToday + ' due today' : tasks.dueToday + ' due today', href: '/my-tasks/', icon: icon(ListChecks) });

  return [
    { title: 'Compliance & Quality', icon: icon(CircleCheck), viewAll: '/compliance/', stats: quality },
    { title: 'Safety & Risk', icon: icon(ShieldAlert), viewAll: '/risks/', stats: safety },
    { title: 'Operations & Workforce', icon: icon(ClipboardCheck), viewAll: '/actions/', stats: work },
    { title: 'Administration & Management', icon: icon(FileText), viewAll: '/business/', stats: admin },
  ].filter((group) => group.stats.length > 0);
}
