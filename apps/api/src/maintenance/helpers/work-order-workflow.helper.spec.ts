import type { ChecklistItem, WorkOrderStatus } from '@growthplug-care/shared-types';
import { NEXT_STATUSES, canMove, inspectionPassed, isChecklistComplete, transitionError, type TransitionContext } from './work-order-workflow.helper';

const base: TransitionContext = { type: 'REACTIVE', from: 'IN_PROGRESS', to: 'COMPLETED', actorId: 'worker', assigneeId: 'worker', resolutionNotes: 'Replaced the valve', labourHours: 1.5, cost: 40 };

describe('transition table', () => {
  it('moves forward through the normal path', () => {
    expect(canMove('REPORTED', 'ASSIGNED')).toBe(true);
    expect(canMove('ASSIGNED', 'IN_PROGRESS')).toBe(true);
    expect(canMove('IN_PROGRESS', 'COMPLETED')).toBe(true);
    expect(canMove('COMPLETED', 'VERIFIED')).toBe(true);
  });
  it('can pause for parts and resume', () => {
    expect(canMove('IN_PROGRESS', 'AWAITING_PARTS')).toBe(true);
    expect(canMove('AWAITING_PARTS', 'IN_PROGRESS')).toBe(true);
  });
  it('lets a completed job be sent back but never skipped ahead', () => {
    expect(canMove('COMPLETED', 'IN_PROGRESS')).toBe(true);
    expect(canMove('REPORTED', 'COMPLETED')).toBe(false);
    expect(canMove('ASSIGNED', 'VERIFIED')).toBe(false);
  });
  it('leaves verified and cancelled jobs finished', () => {
    expect(NEXT_STATUSES.VERIFIED).toEqual([]);
    expect(NEXT_STATUSES.CANCELLED).toEqual([]);
  });
  it('allows reassigning an assigned job', () => expect(canMove('ASSIGNED', 'ASSIGNED')).toBe(true));
  it('offers every status a way to be cancelled except finished ones and completed', () => {
    const cancellable = (Object.keys(NEXT_STATUSES) as WorkOrderStatus[]).filter((status) => canMove(status, 'CANCELLED'));
    expect(cancellable).toEqual(['REPORTED', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_PARTS']);
  });
});

describe('transitionError', () => {
  it('allows a fully recorded completion', () => expect(transitionError(base)).toBeNull());
  it('rejects a move the table does not allow', () => expect(transitionError({ ...base, from: 'REPORTED', to: 'COMPLETED' })).toMatch(/cannot be moved/));
  it('needs notes, hours and cost to complete', () => {
    expect(transitionError({ ...base, resolutionNotes: ' ' })).toMatch(/Describe what was done/);
    expect(transitionError({ ...base, labourHours: null })).toMatch(/hours/);
    expect(transitionError({ ...base, labourHours: -1 })).toMatch(/hours/);
    expect(transitionError({ ...base, cost: undefined })).toMatch(/cost/);
  });
  it('accepts a zero cost', () => expect(transitionError({ ...base, cost: 0 })).toBeNull());
  it('needs a reason to cancel, wait for parts, or send back', () => {
    expect(transitionError({ ...base, to: 'CANCELLED', reason: '' })).toMatch(/cancelled/);
    expect(transitionError({ ...base, to: 'AWAITING_PARTS', reason: 'a' })).toMatch(/waiting for/);
    expect(transitionError({ ...base, from: 'COMPLETED', to: 'IN_PROGRESS', reason: '' })).toMatch(/still needs/);
    expect(transitionError({ ...base, to: 'CANCELLED', reason: 'Raised twice' })).toBeNull();
  });
  it('needs every inspection item marked before an inspection is completed', () => {
    const open: ChecklistItem[] = [{ text: 'Fire exits clear', result: 'PASS' }, { text: 'Alarm test', result: null }];
    expect(transitionError({ ...base, type: 'INSPECTION', checklist: open })).toMatch(/every inspection item/);
    expect(transitionError({ ...base, type: 'INSPECTION', checklist: open.map((item) => ({ ...item, result: 'PASS' as const })) })).toBeNull();
  });
  it('does not let the person who did the work check it', () => {
    expect(transitionError({ ...base, from: 'COMPLETED', to: 'VERIFIED', actorId: 'worker', assigneeId: 'worker' })).toMatch(/Someone other/);
    expect(transitionError({ ...base, from: 'COMPLETED', to: 'VERIFIED', actorId: 'lead', assigneeId: 'worker' })).toBeNull();
  });
  it('lets anyone check a job nobody was assigned to', () => expect(transitionError({ ...base, from: 'COMPLETED', to: 'VERIFIED', actorId: 'lead', assigneeId: null })).toBeNull());
});

describe('checklist helpers', () => {
  it('knows when every item is marked', () => {
    expect(isChecklistComplete([{ text: 'a', result: 'PASS' }, { text: 'b', result: 'FAIL' }])).toBe(true);
    expect(isChecklistComplete([{ text: 'a', result: null }])).toBe(false);
    expect(isChecklistComplete([])).toBe(true);
  });
  it('passes an inspection only when every item passed', () => {
    expect(inspectionPassed([{ text: 'a', result: 'PASS' }, { text: 'b', result: 'FAIL' }])).toBe(false);
    expect(inspectionPassed([{ text: 'a', result: 'PASS' }])).toBe(true);
  });
});
