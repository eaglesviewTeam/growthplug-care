export interface SendEmailInput {
  to: string;
  subject: string;
  heading: string;
  paragraphs: string[];
  actionLabel?: string;
  actionUrl?: string;
}
