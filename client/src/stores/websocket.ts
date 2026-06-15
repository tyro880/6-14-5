import { defineStore } from 'pinia';
import { ref } from 'vue';
import { io } from 'socket.io-client';

export const useWebSocketStore = defineStore('websocket', () => {
  const socket = ref<any>(null);
  const connected = ref(false);
  const subscribedChannels = ref<string[]>([]);

  const listeners = new Map<string, Set<(data: any) => void>>();

  function connect() {
    if (socket.value?.connected) return;

    socket.value = io(window.location.origin, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 5000,
    });

    socket.value.on('connect', () => {
      connected.value = true;
      if (subscribedChannels.value.length > 0) {
        socket.value!.emit('subscribe', { channels: subscribedChannels.value });
      }
    });

    socket.value.on('disconnect', () => {
      connected.value = false;
    });

    const events = ['build:status', 'stage:status', 'log:lines', 'alert:fired', 'flaky:detected'];
    for (const event of events) {
      socket.value.on(event, (data: any) => {
        const eventListeners = listeners.get(event);
        if (eventListeners) {
          for (const listener of eventListeners) {
            listener(data);
          }
        }
      });
    }
  }

  function subscribe(channels: string[]) {
    const newChannels = channels.filter((c) => !subscribedChannels.value.includes(c));
    if (newChannels.length === 0) return;

    subscribedChannels.value.push(...newChannels);
    if (socket.value?.connected) {
      socket.value.emit('subscribe', { channels: newChannels });
    }
  }

  function unsubscribe(channels: string[]) {
    subscribedChannels.value = subscribedChannels.value.filter((c) => !channels.includes(c));
    if (socket.value?.connected) {
      socket.value.emit('unsubscribe', { channels });
    }
  }

  function on(event: string, listener: (data: any) => void) {
    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }
    listeners.get(event)!.add(listener);
  }

  function off(event: string, listener: (data: any) => void) {
    listeners.get(event)?.delete(listener);
  }

  function followLogs(buildId: string) {
    socket.value?.emit('log:follow', { buildId });
  }

  function unfollowLogs(buildId: string) {
    socket.value?.emit('log:unfollow', { buildId });
  }

  return {
    socket,
    connected,
    subscribedChannels,
    connect,
    subscribe,
    unsubscribe,
    on,
    off,
    followLogs,
    unfollowLogs,
  };
});
