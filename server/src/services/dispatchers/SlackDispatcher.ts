import { WebClient } from '@slack/web-api';
import { config } from '../../config';
import { logger } from '../../utils/logger';
import type { DeliveryResult, Dispatcher } from './types';
import type { IAlertDelivery } from '../../models/AlertDelivery';

export class SlackDispatcher implements Dispatcher {
  private client: WebClient;

  constructor() {
    this.client = new WebClient(config.slack.botToken);
  }

  async dispatch(delivery: IAlertDelivery, subject: string, body: string): Promise<DeliveryResult> {
    try {
      const result = await this.client.chat.postMessage({
        channel: delivery.target,
        text: `*${subject}*\n${body}`,
        blocks: [
          {
            type: 'header',
            text: { type: 'plain_text', text: subject },
          },
          {
            type: 'section',
            text: { type: 'mrkdwn', text: body },
          },
        ],
      });

      logger.info({ ts: result.ts, channel: delivery.target }, 'Slack message sent');
      return { success: true, messageId: result.ts };
    } catch (err: any) {
      logger.error({ err, channel: delivery.target }, 'Slack dispatch failed');
      return { success: false, error: err.message };
    }
  }
}

export const slackDispatcher = new SlackDispatcher();
