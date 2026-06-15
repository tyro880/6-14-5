<template>
  <Transition name="toast">
    <div v-if="activeAlerts.length > 0" class="toast-container">
      <div
        v-for="(alert, i) in activeAlerts.slice(0, 3)"
        :key="i"
        class="toast"
        :class="alert.severity"
      >
        <div class="toast-content">
          <span class="toast-type">{{ alert.type }}</span>
          <p class="toast-message">{{ alert.message }}</p>
        </div>
        <button class="toast-dismiss" @click="dismissAlert(i)">x</button>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { useAlertsStore } from '@/stores/alerts';
import { storeToRefs } from 'pinia';
import { onMounted } from 'vue';

const alertsStore = useAlertsStore();
const { activeAlerts } = storeToRefs(alertsStore);

function dismissAlert(index: number) {
  alertsStore.dismissAlert(index);
}

onMounted(() => {
  alertsStore.setupRealtimeUpdates();
});
</script>

<style scoped>
.toast-container {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.toast {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  background: #1e293b;
  border-left: 4px solid #3b82f6;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  min-width: 300px;
  max-width: 400px;
}

.toast.critical {
  border-left-color: #ef4444;
}

.toast.warning {
  border-left-color: #f59e0b;
}

.toast-content {
  flex: 1;
}

.toast-type {
  font-size: 11px;
  text-transform: uppercase;
  color: #64748b;
}

.toast-message {
  font-size: 13px;
  color: #e2e8f0;
  margin-top: 2px;
}

.toast-dismiss {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  font-size: 16px;
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(20px);
}
</style>
