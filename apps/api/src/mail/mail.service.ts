import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { renderEmail } from './templates/email-layout';
import type { SendEmailInput } from './interfaces/send-email.interface';

/**
 * SMTP delivery. When SMTP_HOST is not set the email is logged instead of sent,
 * so local flows (invitations, password reset) still work end to end.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  async send(input: SendEmailInput): Promise<void> {
    const html = renderEmail(input);
    if (!process.env['SMTP_HOST']) {
      this.logger.warn(`SMTP not configured. Email "${input.subject}" to ${input.to}${input.actionUrl ? ` — link: ${input.actionUrl}` : ''}`);
      return;
    }
    try {
      this.transporter ??= nodemailer.createTransport({
        host: process.env['SMTP_HOST'],
        port: Number(process.env['SMTP_PORT'] ?? 587),
        secure: process.env['SMTP_SECURE'] === 'true',
        auth: process.env['SMTP_USER'] ? { user: process.env['SMTP_USER'], pass: process.env['SMTP_PASS'] } : undefined,
      });
      await this.transporter.sendMail({
        from: `"${process.env['SMTP_FROM_NAME'] ?? 'GrowthPlug Care'}" <${process.env['SMTP_FROM_EMAIL'] ?? 'no-reply@growthplug-care.local'}>`,
        to: input.to,
        subject: input.subject,
        html,
      });
    } catch (error) {
      this.logger.error(`Email "${input.subject}" failed: ${error instanceof Error ? error.message : error}`);
    }
  }
}
