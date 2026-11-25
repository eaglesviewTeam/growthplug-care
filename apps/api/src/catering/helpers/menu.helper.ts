import { BadRequestException, ConflictException } from '@nestjs/common';
import { DAY_MS, MAX_CYCLE_WEEKS } from '../constants/catering.constants';
import type { MenuCandidate, MenuItemFacts, PublishableMenu } from '../interfaces/catering.interface';

const utcDay = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

/** 1 is Monday and 7 is Sunday. */
export function isoDayOfWeek(date: Date): number {
  const day = date.getUTCDay();
  return day === 0 ? 7 : day;
}

function mondayOf(date: Date): Date {
  const start = utcDay(date);
  return new Date(start.getTime() - (isoDayOfWeek(start) - 1) * DAY_MS);
}

/**
 * Which week of the cycle and which day a date falls on. Weeks are counted from the Monday of the week the
 * menu starts, so a two-week menu starting on a Wednesday still runs Monday to Sunday. Null before it starts.
 */
export function menuPositionFor(date: Date, menu: { startDate: Date; cycleWeeks: number }): { weekNumber: number; dayOfWeek: number } | null {
  if (utcDay(date).getTime() < utcDay(menu.startDate).getTime()) return null;
  const weeks = Math.round((mondayOf(date).getTime() - mondayOf(menu.startDate).getTime()) / (7 * DAY_MS));
  return { weekNumber: (weeks % menu.cycleWeeks) + 1, dayOfWeek: isoDayOfWeek(date) };
}

/**
 * A menu can go live when it is a draft, has dates that make sense and at least one dish, and every dish
 * sits inside the cycle. Throws a 409 saying what to fix.
 */
export function assertCanPublish(menu: PublishableMenu, items: Array<Pick<MenuItemFacts, 'weekNumber' | 'dayOfWeek' | 'name'>>): void {
  if (menu.status !== 'DRAFT') throw new ConflictException('Only a draft menu can be published.');
  if (menu.endDate && utcDay(menu.endDate).getTime() < utcDay(menu.startDate).getTime()) throw new ConflictException('The menu ends before it starts.');
  if (!items.length) throw new ConflictException('Add at least one dish before publishing.');
  if (items.some((item) => item.weekNumber > menu.cycleWeeks)) throw new ConflictException('A dish is in a week beyond the length of the menu cycle.');
  if (items.some((item) => !item.name.trim())) throw new ConflictException('Every dish needs a name.');
}

export function assertEditable(status: string): void {
  if (status !== 'DRAFT') throw new ConflictException('A published menu cannot be changed. Create a new menu instead.');
}

/** Checks the dishes sent for a menu before they replace the old ones. */
export function assertValidItems(cycleWeeks: number, items: Array<Pick<MenuItemFacts, 'weekNumber' | 'dayOfWeek'>>): void {
  if (cycleWeeks < 1 || cycleWeeks > MAX_CYCLE_WEEKS) throw new BadRequestException(`A menu cycle is between 1 and ${MAX_CYCLE_WEEKS} weeks.`);
  for (const item of items) {
    if (item.weekNumber < 1 || item.weekNumber > cycleWeeks) throw new BadRequestException(`Week ${item.weekNumber} is outside this ${cycleWeeks}-week menu.`);
    if (item.dayOfWeek < 1 || item.dayOfWeek > 7) throw new BadRequestException('A day is between 1 (Monday) and 7 (Sunday).');
  }
}

/** The menu in force at a home on a day: a menu for that home wins over an organisation-wide one, then the latest start. */
export function pickMenuFor<T extends MenuCandidate>(candidates: T[], careHomeId: string, day: Date): T | null {
  const dayStart = utcDay(day).getTime();
  const live = candidates.filter((menu) => (menu.careHomeId === careHomeId || menu.careHomeId === null) && utcDay(menu.startDate).getTime() <= dayStart && (!menu.endDate || utcDay(menu.endDate).getTime() >= dayStart));
  if (!live.length) return null;
  return [...live].sort((a, b) => Number(b.careHomeId === careHomeId) - Number(a.careHomeId === careHomeId) || b.startDate.getTime() - a.startDate.getTime())[0];
}
