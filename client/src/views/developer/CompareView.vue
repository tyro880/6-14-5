<template>
  <div class="compare-view">
    <h2>Build Comparison</h2>
    <div class="selector">
      <div class="selector-row">
        <label>Build A</label>
        <input v-model="buildAId" placeholder="Build ID..." />
      </div>
      <div class="selector-row">
        <label>Build B</label>
        <input v-model="buildBId" placeholder="Build ID..." />
      </div>
      <button @click="runCompare" :disabled="!buildAId || !buildBId || loading">Compare</button>
    </div>

    <div v-if="loading" class="loading">Loading...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="result" class="comparison-result">
      <div class="builds-side-by-side">
        <div class="build-col">
          <h3>Build A: #{{ result.buildA.buildNumber }}</h3>
          <StatusBadge :status="result.buildA.status" />
          <div class="build-meta">
            <span>Branch: {{ result.buildA.branch }}</span>
            <span>Duration: {{ formatDuration(result.buildA.duration) }}</span>
            <span>Commit: {{ result.buildA.commit?.sha?.slice(0, 7) }}</span>
          </div>
        </div>
        <div class="build-col">
          <h3>Build B: #{{ result.buildB.buildNumber }}</h3>
          <StatusBadge :status="result.buildB.status" />
          <div class="build-meta">
            <span>Branch: {{ result.buildB.branch }}</span>
            <span>Duration: {{ formatDuration(result.buildB.duration) }}</span>
            <span>Commit: {{ result.buildB.commit?.sha?.slice(0, 7) }}</span>
          </div>
        </div>
      </div>

      <h3>Summary</h3>
      <div class="summary-grid">
        <div class="summary-item">
          <span class="summary-label">Duration Diff</span>
          <span class="summary-value" :class="{ positive: result.comparison.durationDiff > 0, negative: result.comparison.durationDiff < 0 }">
            {{ result.comparison.durationDiff > 0 ? '+' : '' }}{{ formatDuration(result.comparison.durationDiff) }}
          </span>
        </div>
        <div class="summary-item">
          <span class="summary-label">Status Changed</span>
          <span class="summary-value">{{ result.comparison.statusChanged ? 'Yes' : 'No' }}</span>
        </div>
      </div>

      <h3>Stage Comparison</h3>
      <div class="stages-table">
        <div class="stage-header">
          <span>Stage</span>
          <span>Build A</span>
          <span>Build B</span>
          <span>Duration Diff</span>
          <span>Timeline</span>
        </div>
        <div v-for="stage in result.comparison.stagesDiff" :key="stage.id" class="stage-diff-row">
          <span class="stage-name">{{ stage.name }}</span>
          <StatusBadge :status="stage.statusA" />
          <StatusBadge :status="stage.statusB" />
          <span class="duration-diff" :class="{ positive: stage.durationDiff > 0, negative: stage.durationDiff < 0 }">
            {{ stage.durationDiff > 0 ? '+' : '' }}{{ formatDuration(stage.durationDiff) }}
          </span>
          <span class="timeline-info">{{ formatTime(stage.startedAtA) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useBuildsStore } from '@/stores/builds';
import StatusBadge from '@/components/common/StatusBadge.vue';

const buildsStore = useBuildsStore();

const buildAId = ref('');
const buildBId = ref('');
const loading = ref(false);
const error = ref('');
const result = ref<any>(null);

function formatDuration(ms: number | null): string {
  if (!ms) return '0s';
  const abs = Math.abs(ms);
  const sign = ms < 0 ? '-' : '';
  const seconds = Math.floor(abs / 1000);
  if (seconds < 60) return `${sign}${seconds}s`;
  return `${sign}${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function formatTime(isoString: string | null): string {
  if (!isoString) return 'pending';
  const d = new Date(isoString);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

async function runCompare() {
  loading.value = true;
  error.value = '';
  result.value = null;
  try {
    result.value = await buildsStore.compareBuilds(buildAId.value, buildBId.value);
  } catch (e: any) {
    error.value = e.response?.data?.error || 'Failed to compare builds';
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.selector {
  display: flex;
  gap: 12px;
  align-items: flex-end;
  margin-bottom: 24px;
}

.selector-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.selector-row label {
  font-size: 12px;
  color: #94a3b8;
}

.selector-row input {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 4px;
  padding: 8px 12px;
  color: #e2e8f0;
  font-size: 13px;
  width: 260px;
}

.selector button {
  background: #3b82f6;
  color: #fff;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.selector button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.builds-side-by-side {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 24px;
}

.build-col {
  background: #1e293b;
  border-radius: 8px;
  padding: 16px;
}

.build-col h3 {
  margin-bottom: 8px;
}

.build-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 8px;
  font-size: 13px;
  color: #94a3b8;
}

h3 {
  margin: 16px 0 12px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.summary-item {
  background: #1e293b;
  padding: 12px 16px;
  border-radius: 6px;
}

.summary-label {
  display: block;
  font-size: 12px;
  color: #64748b;
  margin-bottom: 4px;
}

.summary-value {
  font-size: 16px;
  font-weight: 600;
}

.summary-value.positive { color: #ef4444; }
.summary-value.negative { color: #22c55e; }

.stages-table {
  margin-top: 8px;
}

.stage-header {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr 1fr;
  gap: 12px;
  padding: 8px 16px;
  font-size: 12px;
  color: #64748b;
  border-bottom: 1px solid #334155;
}

.stage-diff-row {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr 1fr;
  gap: 12px;
  align-items: center;
  padding: 10px 16px;
  background: #1e293b;
  border-radius: 4px;
  margin-top: 4px;
}

.stage-name {
  font-size: 13px;
}

.duration-diff {
  font-size: 13px;
  font-family: monospace;
}

.duration-diff.positive { color: #ef4444; }
.duration-diff.negative { color: #22c55e; }

.timeline-info {
  font-size: 11px;
  color: #64748b;
  font-family: monospace;
}

.loading, .error {
  padding: 40px;
  text-align: center;
  color: #64748b;
}

.error { color: #ef4444; }
</style>
