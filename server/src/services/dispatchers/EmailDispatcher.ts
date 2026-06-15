import nodemailer from 'nodemailer';
import { config } from '../../config';
import { logger } from '../../utils/logger';
import type { DeliveryResult, Dispatcher } from './types';
import type { IAlertDelivery } from '../../models/AlertDelivery';

export class EmailDispatcher implements Dispatcher {
  private transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? {
        user: config.smtp.user,
        pass: config.smtp.pass,
      } : undefined,
    });
  }

  async dispatch(delivery: IAlertDelivery, subject: string, body: string): Promise<DeliveryResult> {
    try {
      const info = await this.transporter.sendMail({
        from: config.smtp.from,
        to: delivery.target,
        subject: `[CI Monitor] ${subject}`,
        text: body,
        html: this.formatHtml(subject, body),
      });

      logger.info({ messageId: info.messageId, target: delivery.target }, 'Email sent');
      return { success: true, messageId: info.messageId };
    } catch (err: any) {
      logger.error({ err, target: delivery.target }, 'Email dispatch failed');
      return { success: false, error: err.message };
    }
  }

  private formatHtml(subject: string, body: string): string {
    return `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #e53e3e;">${subject}</h2>
        <p style="color: #333; line-height: 1.6;">${body.replace(/\n/g, '<br>')}</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="color: #999; font-size: 12px;">CI/CD Pipeline Monitor</p>
      </div>
    `;
  }
}

export const emailDispatcher = new EmailDispatcher();
