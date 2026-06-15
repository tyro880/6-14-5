import { IAlertDelivery } from '../../models/AlertDelivery';

export interface DeliveryResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface Dispatcher {
  dispatch(delivery: IAlertDelivery, subject: string, body: string): Promise<DeliveryResult>;
}
