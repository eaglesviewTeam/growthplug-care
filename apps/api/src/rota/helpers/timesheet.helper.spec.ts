import { estimatedPay, timesheetFigures } from './timesheet.helper';

describe('timesheet figures', () => {
  const base = { scheduledMinutes: 450, overtimeThreshold: 15, approvedOvertimeMinutes: 0 };

  it('pays what was worked up to the plan until overtime is approved', () => {
    expect(timesheetFigures({ ...base, actualMinutes: 420 })).toEqual({ extraMinutes: 0, payableMinutes: 420 });
    expect(timesheetFigures({ ...base, actualMinutes: 460 })).toEqual({ extraMinutes: 0, payableMinutes: 450 });
    expect(timesheetFigures({ ...base, actualMinutes: 510 })).toEqual({ extraMinutes: 60, payableMinutes: 450 });
    expect(timesheetFigures({ ...base, actualMinutes: 510, approvedOvertimeMinutes: 90 })).toEqual({ extraMinutes: 60, payableMinutes: 510 });
  });

  it('estimates pay with the overtime multiplier', () => {
    expect(estimatedPay(510, 60, 12, 1.5)).toBe(108);
    expect(estimatedPay(510, 60, null)).toBeNull();
  });
});
