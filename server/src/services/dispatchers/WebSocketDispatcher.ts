import { logger } from '../../utils/logger';
import type { DeliveryResult, Dispatcher } from './types';
import type { IAlertDelivery } from '../../models/AlertDelivery';

let ioInstance: any = null;

export function setSocketIOInstance(io: any): void {
  ioInstance = io;
}

export class WebSocketDispatcher implements Dispatcher {
  async dispatch(delivery: IAlertDelivery, subject: string, body: string): Promise<DeliveryResult> {
    if (!ioInstance) {
      return { success: false, error: 'WebSocket server not initialized' };
    }

    try {
      const room = `user:${delivery.recipient.toString()}`;
      ioInstance.to(room).emit('alert:fired', {
        alertId: delivery.alert.toString(),
        type: 'targeted',
        message: `${subject}: ${body}`,
        severity: 'warning',
        timestamp: new Date().toISOString(),
      });

      logger.info({ room, recipient: delivery.recipient.toString() }, 'WebSocket alert dispatched');
      return { success: true };
    } catch (err: any) {
      logger.error({ err }, 'WebSocket dispatch failed');
      return { success: false, error: err.message };
    }
  }
}

export const webSocketDispatcher = new WebSocketDispatcher();
