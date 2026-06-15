<template>
  <div class="health-view">
    <h2>System Health</h2>
    <div class="health-grid">
      <div class="health-card" :class="{ healthy: wsConnected }">
        <h4>WebSocket Server</h4>
        <span>{{ wsConnected ? 'Connected' : 'Disconnected' }}</span>
      </div>
      <div class="health-card" :class="{ healthy: apiHealthy }">
        <h4>API Server</h4>
        <span>{{ apiHealthy ? 'Healthy' : 'Unreachable' }}</span>
      </div>
      <div class="health-card" :class="{ healthy: dbConnected }">
        <h4>MongoDB</h4>
        <span>{{ dbConnected ? 'Connected' : 'Disconnected' }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useWebSocketStore } from '@/stores/websocket';
import { storeToRefs } from 'pinia';
import { api } from '@/utils/api';

const wsStore = useWebSocketStore();
const { connected: wsConnected } = storeToRefs(wsStore);

const apiHealthy = ref(false);
const dbConnected = ref(false);

async function checkHealth() {
  try {
    const { data } = await api.get('/health');
    apiHealthy.value = data.status === 'ok' || data.status === 'degraded';
    dbConnected.value = data.database === 'connected';
  } catch {
    apiHealthy.value = false;
    dbConnected.value = false;
  }
}

onMounted(() => {
  checkHealth();
});
</script>

<style scoped>
.health-view h2 {
  margin-bottom: 20px;
}

.health-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.health-card {
  background: #1e293b;
  border-radius: 8px;
  padding: 20px;
  border-left: 4px solid #ef4444;
}

.health-card.healthy {
  border-left-color: #22c55e;
}

.health-card h4 {
  margin-bottom: 8px;
  font-size: 14px;
}

.health-card span {
  color: #94a3b8;
  font-size: 13px;
}
</style>
