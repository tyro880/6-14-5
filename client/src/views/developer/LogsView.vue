<template>
  <div class="logs-view">
    <div class="logs-header">
      <h2>Build Logs</h2>
      <span class="total">{{ total }} lines</span>
    </div>
    <LogViewer
      :logs="logs"
      :total="total"
      :offset="currentOffset"
      :has-more="hasMore"
      :search-matches="searchMatchIndices"
      @search="handleSearch"
      @load-next="loadNext"
      @load-prev="loadPrev"
      style="height: calc(100vh - 180px)"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useLogsStore } from '@/stores/logs';
import LogViewer from '@/components/logs/LogViewer.vue';

const route = useRoute();
const logsStore = useLogsStore();
const { logs, total, currentOffset, hasMore } = storeToRefs(logsStore);
const searchMatchIndices = ref<number[]>([]);
const buildId = route.params.id as string;
const stageFilter = (route.query.stage as string) || undefined;

function handleSearch(query: string) {
  if (!query) {
    searchMatchIndices.value = [];
    return;
  }
  logsStore.searchLogs(buildId, query);
  const lower = query.toLowerCase();
  searchMatchIndices.value = logs.value
    .map((l, i) => (l.content.toLowerCase().includes(lower) ? i : -1))
    .filter((i) => i >= 0);
}

function loadNext() {
  logsStore.fetchMoreLogs(buildId, 'next', { stage: stageFilter });
}

function loadPrev() {
  logsStore.fetchMoreLogs(buildId, 'prev', { stage: stageFilter });
}

onMounted(() => {
  logsStore.fetchLogs(buildId, { stage: stageFilter });
  logsStore.setupRealtimeUpdates(buildId);
});

onUnmounted(() => {
  logsStore.cleanup(buildId);
});
</script>

<style scoped>
.logs-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.total {
  font-size: 13px;
  color: #64748b;
}
</style>
