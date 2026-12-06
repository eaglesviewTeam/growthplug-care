import { attendanceConcerns, attendanceStatus, distanceMetres, lateMinutes, scheduledMinutes, workedMinutes } from './attendance.helper';

const at = (time: string) => new Date(`2026-12-07T${time}:00Z`);
const shift = { startAt: at('07:00'), endAt: at('15:00'), breakMinutes: 30 };
const record = (clockInAt: Date | null, clockOutAt: Date | null, breaks: { startAt: Date; endAt: Date | null; isPaid: boolean }[] = []) => ({ clockInAt, clockOutAt, breaks, isAbsent: false, needsCheck: false });

describe('attendance rules', () => {
  it('takes unpaid breaks off the time worked, but not paid ones', () => {
    const lunch = { startAt: at('11:00'), endAt: at('11:30'), isPaid: false };
    expect(workedMinutes(record(at('07:00'), at('15:00'), [lunch]))).toBe(450);
    expect(workedMinutes(record(at('07:00'), at('15:00'), [{ ...lunch, isPaid: true }]))).toBe(480);
    expect(scheduledMinutes(shift, false)).toBe(450);
    expect(workedMinutes(record(at('07:00'), null))).toBeNull();
  });

  it('describes where someone is against their shift', () => {
    expect(attendanceStatus(shift, null, at('06:00'), 10)).toBe('SCHEDULED');
    expect(attendanceStatus(shift, null, at('07:05'), 10)).toBe('NOT_STARTED');
    expect(attendanceStatus(shift, null, at('08:00'), 10)).toBe('MISSED_CLOCK_IN');
    expect(attendanceStatus(shift, record(at('07:30'), null), at('08:00'), 10)).toBe('LATE');
    expect(attendanceStatus(shift, record(at('07:00'), null, [{ startAt: at('11:00'), endAt: null, isPaid: false }]), at('11:10'), 10)).toBe('ON_BREAK');
    expect(attendanceStatus(shift, record(at('07:00'), at('13:00')), at('16:00'), 10)).toBe('EARLY_DEPARTURE');
    expect(attendanceStatus(shift, record(at('07:00'), null), at('18:00'), 10)).toBe('MISSED_CLOCK_OUT');
    expect(lateMinutes(shift, at('07:08'), 10)).toBe(0);
  });

  it('notes a long shift without a break', () => {
    expect(attendanceConcerns(shift, record(at('07:00'), at('15:00')))).toEqual(['No break recorded.']);
  });

  it('measures distance', () => {
    expect(distanceMetres({ latitude: 51.5, longitude: -0.1 }, { latitude: 51.5, longitude: -0.1 })).toBe(0);
    expect(distanceMetres({ latitude: 51.5, longitude: -0.1 }, { latitude: 51.501, longitude: -0.1 })).toBeGreaterThan(100);
  });
});
