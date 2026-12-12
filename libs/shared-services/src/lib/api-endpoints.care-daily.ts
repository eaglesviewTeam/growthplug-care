/** API paths for assignments and daily care. */
export const CARE_DAILY_ENDPOINTS = {
  myDay: '/care/my-day',
  dailyLog: '/care/daily-log',
  dailyRecords: '/care/daily-records',
  log: (activityId: string) => `/care/activities/${activityId}/log`,
  activities: (planId: string) => `/care/plans/${planId}/activities`,
  activity: (planId: string, id: string) => `/care/plans/${planId}/activities/${id}`,
  assignments: '/care/assignments',
  endAssignment: (id: string) => `/care/assignments/${id}/end`,
  carers: '/care/carers',
} as const;
