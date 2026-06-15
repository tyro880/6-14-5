<template>
  <div class="alerts-view">
    <h2>Alert Management</h2>
    <div class="active-section" v-if="activeAlerts.length > 0">
      <h3>Active Alerts</h3>
      <div v-for="(alert, i) in activeAlerts" :key="i" class="alert-row" :class="alert.severity">
        <span class="alert-type">{{ alert.type }}</span>
        <span class="alert-message">{{ alert.message }}</span>
        <span class="alert-time">{{ alert.timestamp }}</span>
      </div>
    </div>

    <div class="section-header">
      <h3>Alert Rules</h3>
      <button class="add-btn" @click="showForm = !showForm">
        {{ showForm ? 'Cancel' : '+ New Rule' }}
      </button>
    </div>

    <form v-if="showForm" class="alert-form" @submit.prevent="submitAlert">
      <div class="form-row">
        <label>Type</label>
        <select v-model="newAlert.type" required>
          <option value="build_failure">Build Failure</option>
          <option value="duration_threshold">Duration Threshold</option>
          <option value="flaky_test">Flaky Test</option>
          <option value="system_health">System Health</option>
        </select>
      </div>
      <div class="form-row">
        <label>Metric</label>
        <input v-model="newAlert.condition.metric" placeholder="e.g. duration, failures" required />
      </div>
      <div class="form-row">
        <label>Operator</label>
        <select v-model="newAlert.condition.operator" required>
          <option value="gt">Greater than</option>
          <option value="lt">Less than</option>
          <option value="eq">Equal to</option>
          <option value="consecutive_failures">Consecutive failures</option>
        </select>
      </div>
      <div class="form-row">
        <label>Value</label>
        <input v-model.number="newAlert.condition.value" type="number" required />
      </div>
      <div class="form-row">
        <label>Channel</label>
        <select v-model="channelType">
          <option value="websocket">WebSocket</option>
          <option value="email">Email</option>
          <option value="slack">Slack</option>
        </select>
      </div>
      <button type="submit" class="submit-btn">Create Rule</button>
    </form>

    <div v-if="alerts.length === 0 && !showForm" class="empty">No alert rules configured</div>
    <div v-for="alert in alerts" :key="alert._id" class="rule-row">
      <span class="rule-type">{{ alert.type }}</span>
      <span class="rule-condition">{{ alert.condition.metric }} {{ alert.condition.operator }} {{ alert.condition.value }}</span>
      <span class="rule-status" :class="{ active: alert.isActive }">
        {{ alert.isActive ? 'Active' : 'Disabled' }}
      </span>
      <button class="delete-btn" @click="handleDelete(alert._id)">Delete</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useAlertsStore } from '@/stores/alerts';

const alertsStore = useAlertsStore();
const { alerts, activeAlerts } = storeToRefs(alertsStore);

const showForm = ref(false);
const channelType = ref('websocket');
const newAlert = reactive({
  type: 'build_failure' as string,
  condition: { metric: '', operator: 'gt' as string, value: 0 },
});

async function submitAlert() {
  await alertsStore.createAlert({
    ...newAlert,
    repository: null,
    channels: [{ type: channelType.value, target: 'default' }],
  });
  newAlert.type = 'build_failure';
  newAlert.condition = { metric: '', operator: 'gt', value: 0 };
  channelType.value = 'websocket';
  showForm.value = false;
}

function handleDelete(id: string) {
  alertsStore.deleteAlert(id);
}

onMounted(() => {
  alertsStore.fetchAlerts();
  alertsStore.setupRealtimeUpdates();
});
</script>

<style scoped>
.alerts-view h2 {
  margin-bottom: 20px;
}

h3 {
  margin: 16px 0 12px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.add-btn {
  background: #3b82f6;
  color: #fff;
  border: none;
  padding: 6px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}

.alert-form {
  background: #1e293b;
  padding: 16px;
  border-radius: 8px;
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.form-row label {
  min-width: 80px;
  font-size: 13px;
  color: #94a3b8;
}

.form-row select,
.form-row input {
  flex: 1;
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 4px;
  padding: 6px 10px;
  color: #e2e8f0;
  font-size: 13px;
}

.submit-btn {
  align-self: flex-end;
  background: #22c55e;
  color: #fff;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.alert-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: #1e293b;
  border-radius: 6px;
  margin-bottom: 8px;
  border-left: 4px solid #3b82f6;
}

.alert-row.critical {
  border-left-color: #ef4444;
}

.alert-row.warning {
  border-left-color: #f59e0b;
}

.alert-type {
  font-size: 11px;
  text-transform: uppercase;
  color: #64748b;
  min-width: 120px;
}

.alert-message {
  flex: 1;
  font-size: 13px;
}

.alert-time {
  font-size: 11px;
  color: #64748b;
}

.rule-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: #1e293b;
  border-radius: 6px;
  margin-bottom: 8px;
}

.rule-type {
  font-size: 12px;
  color: #94a3b8;
  min-width: 140px;
}

.rule-condition {
  flex: 1;
  font-size: 13px;
  font-family: monospace;
}

.rule-status {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  background: #374151;
  color: #9ca3af;
}

.rule-status.active {
  background: #14532d;
  color: #4ade80;
}

.delete-btn {
  background: #dc2626;
  color: #fff;
  border: none;
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 11px;
}

.empty {
  padding: 20px;
  text-align: center;
  color: #64748b;
}
</style>
