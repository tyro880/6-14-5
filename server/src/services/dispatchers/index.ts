import type { Dispatcher } from './types';
import { emailDispatcher } from './EmailDispatcher';
import { slackDispatcher } from './SlackDispatcher';
import { webSocketDispatcher } from './WebSocketDispatcher';

export { setSocketIOInstance } from './WebSocketDispatcher';
export type { DeliveryResult, Dispatcher } from './types';

const dispatchers: Record<string, Dispatcher> = {
  email: emailDispatcher,
  slack: slackDispatcher,
  websocket: webSocketDispatcher,
};

export function getDispatcher(channel: 'websocket' | 'email' | 'slack'): Dispatcher {
  return dispatchers[channel];
}
