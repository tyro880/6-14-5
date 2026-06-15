<template>
  <div class="bottleneck-view">
    <header class="view-header">
      <h1>Pipeline Bottleneck Analysis</h1>
      <p class="subtitle">Identify slowest pipeline stages using percentile-based analysis</p>
    </header>

    <div class="filters">
      <select v-model="filters.repository" @change="loadData">
        <option value="">All Repositories</option>
        <option v-for="repo in repositories" :key="repo._id" :value="repo._id">
          {{ repo.fullName }}
        </option>
      </select>
      <input v-model="filters.branch" placeholder="Branch (optional)" @change="loadData" />
      <select v-model="filters.days" @change="loadData">
        <option :value="7">Last 7 days</option>
        <option :value="14">Last 14 days</option>
        <option :value="30">Last 30 days</option>
        <option :value="60">Last 60 days</option>
        <option :value="90">Last 90 days</option>
      </select>
      <select v-model="filters.percentile" @change="loadData">
        <option :value="75">P75</option>
        <option :value="90">P90</option>
        <option :value="95">P95</option>
        <option :value="99">P99</option>
      </select>
    </div>

    <div v-if="loading" class="loading">Loading analysis...</div>

    <div v-else-if="bottlenecks.length === 0" class="empty">
      No bottleneck data available. Ensure builds have completed stages with duration data.
    </div>

    <template v-else>
      <section class="chart-section">
        <h2>Top Slowest Stages (P{{ filters.percentile }})</h2>
        <v-chart :option="barChartOption" class="chart" autoresize />
      </section>

      <section class="bottleneck-table">
        <h2>Stage Details</h2>
        <table>
          <thead>
            <tr>
              <th>Stage</th>
              <th>Repository</th>
              <th>Samples</th>
              <th>Build Time %</th>
              <th>P50</th>
              <th>P90</th>
              <th>P95</th>
              <th>Avg</th>
              <th>Max</th>
              <th>Trend</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="b in bottlenecks"
              :key="`${b.repositoryId}-${b.stageName}`"
              @click="selectStage(b)"
              :class="{ selected: selectedStage?.stageName === b.stageName && selectedStage?.repositoryId === b.repositoryId }"
            >
              <td class="stage-name">{{ b.stageName }}</td>
              <td>{{ b.repositoryName }}</td>
              <td>{{ b.sampleCount }}</td>
              <td class="proportion">{{ b.avgProportion }}%</td>
              <td>{{ formatDuration(b.percentiles[50]) }}</td>
              <td>{{ formatDuration(b.percentiles[90]) }}</td>
              <td>{{ formatDuration(b.percentiles[95]) }}</td>
              <td>{{ formatDuration(b.avgDuration) }}</td>
              <td>{{ formatDuration(b.maxDuration) }}</td>
              <td>
                <span :class="['trend', b.trend]">
                  {{ b.trend === 'improving' ? '↓' : b.trend === 'degrading' ? '↑' : '→' }}
                  {{ b.trend }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section v-if="distribution" class="chart-section">
        <h2>Distribution: {{ distribution.stageName }}</h2>
        <v-chart :option="distributionChartOption" class="chart" autoresize />
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useAnalyticsStore } from '@/stores/analytics';
import VChart from 'vue-echarts';
import type { StageBottleneck } from '@ci-monitor/shared';
import { api } from '@/utils/api';

const analyticsStore = useAnalyticsStore();
const { bottlenecks, distribution, loading } = storeToRefs(analyticsStore);

const repositories = ref<Array<{ _id: string; fullName: string }>>([]);
const selectedStage = ref<StageBottleneck | null>(null);

const filters = ref({
  repository: '',
  branch: '',
  days: 30,
  percentile: 90,
});

onMounted(async () => {
  const { data } = await api.get('/repositories');
  repositories.value = data;
  loadData();
});

function loadData() {
  analyticsStore.fetchBottlenecks({
    repository: filters.value.repository || undefined,
    branch: filters.value.branch || undefined,
    days: filters.value.days,
    percentile: filters.value.percentile,
  });
}

function selectStage(b: StageBottleneck) {
  selectedStage.value = b;
  analyticsStore.fetchDistribution(b.repositoryId, b.stageName, filters.value.days);
}

function formatDuration(ms: number): string {
  if (!ms) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

const barChartOption = computed(() => {
  const top = bottlenecks.value.slice(0, 15);
  const p = filters.value.percentile;

  return {
    tooltip: { trigger: 'axis', formatter: (params: any) => {
      const item = params[0];
      return `${item.name}<br/>P${p}: ${formatDuration(item.value)}`;
    }},
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      data: top.map((b) => `${b.stageName}\n(${b.repositoryName})`),
      axisLabel: { rotate: 30, fontSize: 10 },
    },
    yAxis: {
      type: 'value',
      name: 'Duration (ms)',
      axisLabel: { formatter: (v: number) => formatDuration(v) },
    },
    series: [{
      type: 'bar',
      data: top.map((b) => ({
        value: b.percentiles[p] || b.avgDuration,
        itemStyle: {
          color: b.trend === 'degrading' ? '#e53e3e' : b.trend === 'improving' ? '#38a169' : '#4299e1',
        },
      })),
    }],
  };
});

const distributionChartOption = computed(() => {
  if (!distribution.value) return {};

  return {
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: distribution.value.buckets.map((b) => `${formatDuration(b.min)}-${formatDuration(b.max)}`),
      axisLabel: { rotate: 30, fontSize: 10 },
    },
    yAxis: { type: 'value', name: 'Count' },
    series: [{
      type: 'bar',
      data: distribution.value.buckets.map((b) => b.count),
      itemStyle: { color: '#4299e1' },
    }],
  };
});
</script>

<style scoped>
.bottleneck-view {
  padding: 24px;
  max-width: 1400px;
  margin: 0 auto;
}

.view-header h1 {
  font-size: 1.5rem;
  margin-bottom: 4px;
}

.subtitle {
  color: #666;
  font-size: 0.9rem;
}

.filters {
  display: flex;
  gap: 12px;
  margin: 16px 0;
  flex-wrap: wrap;
}

.filters select,
.filters input {
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.875rem;
}

.loading,
.empty {
  text-align: center;
  padding: 48px;
  color: #666;
}

.chart-section {
  margin: 24px 0;
}

.chart-section h2 {
  font-size: 1.1rem;
  margin-bottom: 12px;
}

.chart {
  width: 100%;
  height: 350px;
}

.bottleneck-table {
  margin: 24px 0;
}

.bottleneck-table h2 {
  font-size: 1.1rem;
  margin-bottom: 12px;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

th, td {
  padding: 10px 12px;
  text-align: left;
  border-bottom: 1px solid #eee;
}

th {
  font-weight: 600;
  color: #555;
  background: #f9fafb;
}

tr:hover {
  background: #f0f7ff;
  cursor: pointer;
}

tr.selected {
  background: #e6f0ff;
}

.stage-name {
  font-weight: 500;
  font-family: monospace;
}

.proportion {
  font-weight: 600;
  color: #c05621;
}

.trend {
  font-size: 0.8rem;
  padding: 2px 6px;
  border-radius: 3px;
}

.trend.improving {
  color: #22543d;
  background: #c6f6d5;
}

.trend.degrading {
  color: #742a2a;
  background: #fed7d7;
}

.trend.stable {
  color: #2c5282;
  background: #bee3f8;
}
</style>
