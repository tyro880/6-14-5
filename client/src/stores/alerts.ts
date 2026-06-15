import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from '@/utils/api';
import { useWebSocketStore } from './websocket';
import type { Alert } from '@ci-monitor/shared';

export const useAlertsStore = defineStore('alerts', () => {
  const alerts = ref<Alert[]>([]);
  const activeAlerts = ref<any[]>([]);
  const loading = ref(false);

  const wsStore = useWebSocketStore();

  function setupRealtimeUpdates() {
    wsStore.subscribe(['alerts']);
    wsStore.on('alert:fired', (data: any) => {
      activeAlerts.value.unshift(data);
      if (activeAlerts.value.length > 50) {
        activeAlerts.value.pop();
      }
    });
  }

  async function fetchAlerts() {
    loading.value = true;
    try {
      const { data } = await api.get('/alerts');
      alerts.value = data;
    } finally {
      loading.value = false;
    }
  }

  async function createAlert(input: any) {
    const { data } = await api.post('/alerts', input);
    alerts.value.unshift(data);
    return data;
  }

  async function deleteAlert(id: string) {
    await api.delete(`/alerts/${id}`);
    alerts.value = alerts.value.filter((a) => a._id !== id);
  }

  function dismissAlert(index: number) {
    activeAlerts.value.splice(index, 1);
  }

  return {
    alerts,
    activeAlerts,
    loading,
    fetchAlerts,
    createAlert,
    deleteAlert,
    dismissAlert,
    setupRealtimeUpdates,
  };
});
