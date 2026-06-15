<template>
  <div class="overview">
    <h2>Operations Overview</h2>
    <div class="stats-grid">
      <div class="stat-card">
        <span class="stat-value">{{ overview.runningNow }}</span>
        <span class="stat-label">Running Now</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">{{ overview.last24h.total }}</span>
        <span class="stat-label">Builds (24h)</span>
      </div>
      <div class="stat-card failure">
        <span class="stat-value">{{ overview.last24h.failed }}</span>
        <span class="stat-label">Failed (24h)</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">{{ Math.round(overview.last24h.successRate * 100) }}%</span>
        <span class="stat-label">Success Rate</span>
      </div>
    </div>
    <h3>All Builds (System-wide)</h3>
    <BuildList :builds="builds" :loading="loading" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useBuildsStore } from '@/stores/builds';
import { api } from '@/utils/api';
import BuildList from '@/components/builds/BuildList.vue';

const buildsStore = useBuildsStore();
const { builds, loading } = storeToRefs(buildsStore);

const overview = ref({
  totalBuilds: 0,
  last24h: { total: 0, failed: 0, successRate: 1 },
  runningNow: 0,
});

onMounted(async () => {
  buildsStore.fetchBuilds();
  buildsStore.setupRealtimeUpdates();
  try {
    const { data } = await api.get('/analytics/overview');
    overview.value = data;
  } catch {}
});
</script>

<style scoped>
.overview h2 {
  margin-bottom: 20px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  background: #1e293b;
  border-radius: 8px;
  padding: 20px;
  text-align: center;
}

.stat-value {
  display: block;
  font-size: 28px;
  font-weight: 700;
  color: #3b82f6;
}

.stat-card.failure .stat-value {
  color: #ef4444;
}

.stat-label {
  font-size: 13px;
  color: #64748b;
  margin-top: 4px;
}

h3 {
  margin-bottom: 12px;
}
</style>
