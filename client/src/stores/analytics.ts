import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from '@/utils/api';
import type { StageBottleneck, StageDurationDistribution } from '@ci-monitor/shared';

export const useAnalyticsStore = defineStore('analytics', () => {
  const bottlenecks = ref<StageBottleneck[]>([]);
  const distribution = ref<StageDurationDistribution | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function fetchBottlenecks(filters: {
    repository?: string;
    branch?: string;
    days?: number;
    percentile?: number;
  } = {}) {
    loading.value = true;
    error.value = null;
    try {
      const params = new URLSearchParams();
      if (filters.repository) params.set('repository', filters.repository);
      if (filters.branch) params.set('branch', filters.branch);
      if (filters.days) params.set('days', filters.days.toString());
      if (filters.percentile) params.set('percentile', filters.percentile.toString());

      const { data } = await api.get(`/analytics/bottlenecks?${params.toString()}`);
      bottlenecks.value = data;
    } catch (err: any) {
      error.value = err.message || 'Failed to fetch bottlenecks';
    } finally {
      loading.value = false;
    }
  }

  async function fetchDistribution(repository: string, stageName: string, days = 30) {
    try {
      const params = new URLSearchParams({ repository, days: days.toString() });
      const { data } = await api.get(`/analytics/bottlenecks/${encodeURIComponent(stageName)}/distribution?${params.toString()}`);
      distribution.value = data;
    } catch (err: any) {
      error.value = err.message || 'Failed to fetch distribution';
    }
  }

  return {
    bottlenecks,
    distribution,
    loading,
    error,
    fetchBottlenecks,
    fetchDistribution,
  };
});
