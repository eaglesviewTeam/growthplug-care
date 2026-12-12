/** What one member of staff recorded on a day: care activities and medicine doses. */
export interface StaffDailyRecord {
  staffId: string;
  staffName: string;
  activitiesDone: number;
  activitiesNotDone: number;
  activitiesRefused: number;
  residents: number;
  dosesRecorded: number;
  firstRecordedAt: string | null;
  lastRecordedAt: string | null;
}
