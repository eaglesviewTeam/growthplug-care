export type TransportTab = 'bookings' | 'vehicles';

export type BookingActionMode = 'start' | 'complete' | 'cancel';

/** One line of the pre-trip checklist as the driver fills it in. */
export interface InspectionAnswer {
  ok: boolean;
  note: string;
}
