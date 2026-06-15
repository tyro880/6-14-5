<template>
  <div class="builds-view">
    <div class="page-header">
      <h2>Builds</h2>
      <div class="filters">
        <select v-model="statusFilter" @change="applyFilters">
          <option value="">All Statuses</option>
          <option value="running">Running</option>
          <option value="success">Success</option>
          <option value="failure">Failed</option>
          <option value="queued">Queued</option>
        </select>
        <input v-model="branchFilter" placeholder="Branch..." @input="applyFilters" />
      </div>
    </div>
    <BuildList :builds="builds" :loading="loading" />
    <div class="pagination" v-if="totalPages > 1">
      <button :disabled="page <= 1" @click="prevPage">Previous</button>
      <span class="page-info">Page {{ page }} of {{ totalPages }}</span>
      <button :disabled="page >= totalPages" @click="nextPage">Next</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useBuildsStore } from '@/stores/builds';
import BuildList from '@/components/builds/BuildList.vue';

const buildsStore = useBuildsStore();
const { builds, loading, total, page } = storeToRefs(buildsStore);

const statusFilter = ref('');
const branchFilter = ref('');

const totalPages = computed(() => Math.ceil(total.value / 20));

function applyFilters() {
  page.value = 1;
  buildsStore.fetchBuilds({
    status: statusFilter.value || undefined,
    branch: branchFilter.value || undefined,
  } as any);
}

function nextPage() {
  page.value++;
  buildsStore.fetchBuilds({
    status: statusFilter.value || undefined,
    branch: branchFilter.value || undefined,
  } as any);
}

function prevPage() {
  page.value--;
  buildsStore.fetchBuilds({
    status: statusFilter.value || undefined,
    branch: branchFilter.value || undefined,
  } as any);
}

onMounted(() => {
  buildsStore.fetchBuilds();
  buildsStore.setupRealtimeUpdates();
});
</script>

<style scoped>
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.filters {
  display: flex;
  gap: 8px;
}

.filters select,
.filters input {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 4px;
  padding: 6px 10px;
  color: #e2e8f0;
  font-size: 13px;
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #334155;
}

.pagination button {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 4px;
  padding: 6px 14px;
  color: #e2e8f0;
  cursor: pointer;
  font-size: 13px;
}

.pagination button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.page-info {
  font-size: 13px;
  color: #94a3b8;
}
</style>
