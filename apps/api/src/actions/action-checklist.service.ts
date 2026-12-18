import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ActionChecklistItemView, ActionChecklistKind, RequestUser } from '@growthplug-care/shared-types';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { CHECKLIST_LABEL_LENGTH, CHECKLIST_MAX_ITEMS } from './constants/action.constants';

/** One line per step, with any bullet or number in front of it removed. */
export function checklistLabels(text: string | null | undefined): string[] {
  return (text ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
    .map((line) => line.slice(0, CHECKLIST_LABEL_LENGTH))
    .slice(0, CHECKLIST_MAX_ITEMS);
}

/** The tickable lines of an action's plan and verification. They come from the text, so editing the text edits them. */
@Injectable()
export class ActionChecklistService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actionId: string): Promise<ActionChecklistItemView[]> {
    const rows = await this.prisma.actionChecklistItem.findMany({ where: { actionId }, orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }] });
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind as ActionChecklistKind,
      label: row.label,
      completed: row.completed,
      completedAt: row.completedAt?.toISOString() ?? null,
      completedByName: (row.completedBy as { name?: string } | null)?.name ?? null,
    }));
  }

  /** Makes the stored lines match the text. A line that is still there keeps whether it was ticked. */
  async sync(organisationId: string, actionId: string, kind: ActionChecklistKind, text: string | null | undefined): Promise<void> {
    const labels = checklistLabels(text);
    const existing = await this.prisma.actionChecklistItem.findMany({ where: { actionId, kind } });
    const keep = new Set<string>();
    for (const [index, label] of labels.entries()) {
      const match = existing.find((row) => row.label === label && !keep.has(row.id));
      if (match) {
        keep.add(match.id);
        if (match.sortOrder !== index) await this.prisma.actionChecklistItem.update({ where: { id: match.id }, data: { sortOrder: index } });
      } else {
        await this.prisma.actionChecklistItem.create({ data: { organisationId, actionId, kind, label, sortOrder: index } });
      }
    }
    const stale = existing.filter((row) => !keep.has(row.id) && !labels.includes(row.label)).map((row) => row.id);
    if (stale.length) await this.prisma.actionChecklistItem.deleteMany({ where: { id: { in: stale } } });
  }

  /** Actions written before ticking existed have text but no lines yet: build them the first time one is opened. */
  async ensure(organisationId: string, actionId: string, plan: string | null, verification: string | null): Promise<void> {
    if (!checklistLabels(plan).length && !checklistLabels(verification).length) return;
    if (await this.prisma.actionChecklistItem.count({ where: { actionId } })) return;
    await this.sync(organisationId, actionId, 'PLAN', plan);
    await this.sync(organisationId, actionId, 'VERIFICATION', verification);
  }

  async tick(user: RequestUser, actionId: string, itemId: string, completed: boolean): Promise<void> {
    const item = await this.prisma.actionChecklistItem.findFirst({ where: { id: itemId, actionId, organisationId: user.organisationId } });
    if (!item) throw new NotFoundException('That step was not found.');
    await this.prisma.actionChecklistItem.update({
      where: { id: itemId },
      data: { completed, completedAt: completed ? new Date() : null, completedBy: completed ? { ...(CreatorHelper.resolve(user) as object), name: user.name } : undefined },
    });
  }

  /** The action plan steps still to be ticked. Evidence lines are ticked by the person who verifies, so they do not count. */
  planStepsLeft(actionId: string): Promise<number> {
    return this.prisma.actionChecklistItem.count({ where: { actionId, kind: 'PLAN', completed: false } });
  }

  /** Percentage of steps ticked, or null when the action has no steps. */
  async progress(actionId: string): Promise<number | null> {
    const [total, done] = await Promise.all([
      this.prisma.actionChecklistItem.count({ where: { actionId } }),
      this.prisma.actionChecklistItem.count({ where: { actionId, completed: true } }),
    ]);
    return total ? Math.round((done / total) * 100) : null;
  }
}
