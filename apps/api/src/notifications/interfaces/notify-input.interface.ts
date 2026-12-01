export interface NotifyInput {
  type: string;
  title: string;
  body?: string;
  link?: string;
  /** The care home it is about. Left out, it is worked out from the link where the link opens a single record. */
  careHomeId?: string;
}
