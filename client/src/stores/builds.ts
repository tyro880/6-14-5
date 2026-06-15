import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '@/utils/api';
import { useWebSocketStore } from './websocket';
import type { Build, BuildStatus } from '@ci-monitor/shared';

export const useBuildsStore = defineStore('builds', () => {
  const builds = ref<Build[]>([]);
  const currentBuild = ref<Build | null>(null);
  const loading = ref(false);
  const total = ref(0);
  const page = ref(1);

  const wsStore = useWebSocketStore();

  function setupRealtimeUpdates() {
    wsStore.on('build:status', (data: any) => {
      const idx = builds.value.findIndex((b) => b._id === data.buildId);
      if (idx !== -1) {
        builds.value[idx] = { ...builds.value[idx], status: data.status, updatedAt: data.updatedAt } as Build;
      }
      if (currentBuild.value && currentBuild.value._id === data.buildId) {
        currentBuild.value = { ...currentBuild.value, status: data.status, updatedAt: data.updatedAt } as Build;
      }
    });

    wsStore.on('stage:status', (data: any) => {
      if (currentBuild.value && currentBuild.value._id === data.buildId) {
        const stage = currentBuild.value.stages.find((s) => s.id === data.stageId);
        if (stage) {
          stage.status = data.status;
          stage.startedAt = data.startedAt;
          stage.finishedAt = data.finishedAt;
        }
      }
    });
  }

  async function fetchBuilds(filters?: { repository?: string; branch?: string; status?: BuildStatus }) {
    loading.value = true;
    try {
      const params = { ...filters, page: page.value, limit: 20 };
      const { data } = await api.get('/builds', { params });
      builds.value = data.builds;
      total.value = data.total;
    } finally {
      loading.value = false;
    }
  }

  async function fetchBuild(id: string) {
    loading.value = true;
    try {
      const { data } = await api.get(`/builds/${id}`);
      currentBuild.value = data;
      wsStore.subscribe([`build:${id}`, `repo:${data.repository?._id || data.repository}`]);
    } finally {
      loading.value = false;
    }
  }

  async function compareBuilds(buildAId: string, buildBId: string) {
    const { data } = await api.get('/builds/compare', { params: { buildA: buildAId, buildB: buildBId } });
    return data;
  }

  const runningBuilds = computed(() => builds.value.filter((b) => b.status === 'running'));
  const failedBuilds = computed(() => builds.value.filter((b) => b.status === 'failure'));

  return {
    builds,
    currentBuild,
    loading,
    total,
    page,
    runningBuilds,
    failedBuilds,
    fetchBuilds,
    fetchBuild,
    compareBuilds,
    setupRealtimeUpdates,
  };
});
