import { canMoveRoom, checkTransition, nextStatuses, transitionKind, transitionPermission } from './resident-workflow.helper';

const now = new Date('2026-06-10T12:00:00Z');
const day = (value: string) => new Date(value);

describe('resident transitions', () => {
  it('follows the admission order', () => {
    expect(nextStatuses('ENQUIRY')).toEqual(['ASSESSMENT', 'DECLINED']);
    expect(nextStatuses('OFFERED')).toContain('ADMITTED');
    expect(nextStatuses('DISCHARGED')).toEqual([]);
    expect(nextStatuses('DECEASED')).toEqual([]);
  });

  it('refuses a change that skips a step or goes backwards', () => {
    expect(checkTransition('ENQUIRY', 'ADMITTED', {}, now)).toMatch(/cannot be changed/);
    expect(checkTransition('ADMITTED', 'ENQUIRY', {}, now)).toMatch(/cannot be changed/);
    expect(checkTransition('DISCHARGED', 'ADMITTED', {}, now)).toMatch(/cannot be changed/);
    expect(checkTransition('ADMITTED', 'ADMITTED', {}, now)).toMatch(/already/);
  });

  it('needs a reason to decline or discharge', () => {
    expect(checkTransition('ENQUIRY', 'DECLINED', {}, now)).toMatch(/why/);
    expect(checkTransition('ENQUIRY', 'DECLINED', { reason: 'Needs nursing care' }, now)).toBeNull();
    expect(checkTransition('ADMITTED', 'DISCHARGED', { date: day('2026-06-09') }, now)).toMatch(/why/);
    expect(checkTransition('ADMITTED', 'DISCHARGED', { reason: 'Moved nearer family', date: day('2026-06-09') }, now)).toBeNull();
  });

  it('needs a date for discharge or death, and not in the future', () => {
    expect(checkTransition('ADMITTED', 'DECEASED', {}, now)).toMatch(/date/);
    expect(checkTransition('ADMITTED', 'DECEASED', { date: day('2026-07-01') }, now)).toMatch(/future/);
    expect(checkTransition('ADMITTED', 'DECEASED', { date: day('2026-06-10') }, now)).toBeNull();
  });

  it('needs a room and an admission date to admit from an offer', () => {
    expect(checkTransition('OFFERED', 'ADMITTED', { date: day('2026-06-10') }, now)).toMatch(/room/);
    expect(checkTransition('OFFERED', 'ADMITTED', { roomId: 'room-1' }, now)).toMatch(/admission date/);
    expect(checkTransition('OFFERED', 'ADMITTED', { roomId: 'room-1', date: day('2026-06-10') }, now)).toBeNull();
    expect(checkTransition('OFFERED', 'ADMITTED', { hasRoom: true, date: day('2026-06-10') }, now)).toBeNull();
  });

  it('lets a stay resume from leave or hospital without a room or date', () => {
    expect(checkTransition('ON_LEAVE', 'ADMITTED', {}, now)).toBeNull();
    expect(checkTransition('IN_HOSPITAL', 'ADMITTED', {}, now)).toBeNull();
    expect(checkTransition('ADMITTED', 'IN_HOSPITAL', {}, now)).toBeNull();
  });

  it('names the kind of change and the permission it needs', () => {
    expect(transitionKind('OFFERED', 'ADMITTED')).toBe('ADMIT');
    expect(transitionKind('ON_LEAVE', 'ADMITTED')).toBe('RETURN');
    expect(transitionPermission('OFFERED', 'ADMITTED')).toBe('resident:assign');
    expect(transitionPermission('IN_HOSPITAL', 'ADMITTED')).toBe('resident:edit');
    expect(transitionPermission('ADMITTED', 'DISCHARGED')).toBe('resident:close');
    expect(transitionPermission('ENQUIRY', 'ASSESSMENT')).toBe('resident:edit');
  });

  it('allows room moves only while the person lives in the home', () => {
    expect(canMoveRoom('ADMITTED')).toBe(true);
    expect(canMoveRoom('IN_HOSPITAL')).toBe(true);
    expect(canMoveRoom('OFFERED')).toBe(false);
    expect(canMoveRoom('DISCHARGED')).toBe(false);
  });
});
