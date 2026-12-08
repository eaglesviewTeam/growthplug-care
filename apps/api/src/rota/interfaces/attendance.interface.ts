export interface ShiftTimes {
  startAt: Date;
  endAt: Date;
  breakMinutes: number;
}

export interface BreakTimes {
  startAt: Date;
  endAt: Date | null;
  isPaid: boolean;
}

export interface AttendanceTimes {
  clockInAt: Date | null;
  clockOutAt: Date | null;
  isAbsent: boolean;
  needsCheck: boolean;
  breaks: BreakTimes[];
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}
