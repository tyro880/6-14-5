<template>
  <div class="flaky-panel">
    <h3>Flaky Tests</h3>
    <div v-if="tests.length === 0" class="empty">No flaky tests detected</div>
    <div v-for="test in tests" :key="test._id" class="flaky-item">
      <div class="flaky-header">
        <span class="test-name">{{ test.testName }}</span>
        <span class="score" :style="{ color: scoreColor(test.flakinessScore) }">
          {{ Math.round(test.flakinessScore * 100) }}%
        </span>
      </div>
      <div class="flaky-meta">
        <span>Suite: {{ test.suite }}</span>
        <span>Pass rate: {{ Math.round(test.passRate * 100) }}%</span>
        <span>Runs: {{ test.totalRuns }}</span>
      </div>
      <div class="sparkline">
        <span
          v-for="(r, i) in test.recentResults"
          :key="i"
          class="spark-dot"
          :class="r.status"
        />
      </div>
      <button
        v-if="test.status === 'active'"
        class="resolve-btn"
        @click="$emit('resolve', test._id)"
      >
        Mark Resolved
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { FlakyTest } from '@ci-monitor/shared';

defineProps<{ tests: FlakyTest[] }>();
defineEmits<{ resolve: [testId: string] }>();

function scoreColor(score: number): string {
  if (score > 0.7) return '#ef4444';
  if (score > 0.4) return '#f59e0b';
  return '#22c55e';
}
</script>

<style scoped>
.flaky-panel {
  background: #1e293b;
  border-radius: 8px;
  padding: 16px;
}

h3 {
  margin-bottom: 12px;
  font-size: 16px;
}

.empty {
  color: #64748b;
  padding: 20px 0;
  text-align: center;
}

.flaky-item {
  padding: 12px 0;
  border-bottom: 1px solid #334155;
}

.flaky-item:last-child {
  border-bottom: none;
}

.flaky-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.test-name {
  font-size: 13px;
  color: #e2e8f0;
  font-family: monospace;
}

.score {
  font-weight: 700;
  font-size: 14px;
}

.flaky-meta {
  display: flex;
  gap: 12px;
  font-size: 11px;
  color: #64748b;
  margin: 4px 0;
}

.sparkline {
  display: flex;
  gap: 2px;
  margin: 8px 0;
}

.spark-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
}

.spark-dot.passed {
  background: #22c55e;
}

.spark-dot.failed {
  background: #ef4444;
}

.resolve-btn {
  background: #374151;
  color: #e2e8f0;
  border: none;
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}

.resolve-btn:hover {
  background: #4b5563;
}
</style>
