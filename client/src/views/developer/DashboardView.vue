<template>
  <div class="dashboard">
    <h2>Developer Dashboard</h2>
    <div class="stats-grid">
      <div class="stat-card">
        <span class="stat-value">{{ runningBuilds.length }}</span>
        <span class="stat-label">Running</span>
      </div>
      <div class="stat-card failure">
        <span class="stat-value">{{ failedBuilds.length }}</span>
        <span class="stat-label">Failed</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">{{ builds.length }}</span>
        <span class="stat-label">Recent</span>
      </div>
    </div>
    <h3>Recent Builds</h3>
    <BuildList :builds="builds" :loading="loading" />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useBuildsStore } from '@/stores/builds';
import BuildList from '@/components/builds/BuildList.vue';

const buildsStore = useBuildsStore();
const { builds, loading, runningBuilds, failedBuilds } = storeToRefs(buildsStore);

onMounted(() => {
  buildsStore.fetchBuilds();
  buildsStore.setupRealtimeUpdates();
});
</script>

<style scoped>
.dashboard h2 {
  margin-bottom: 20px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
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
  font-size: 32px;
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
