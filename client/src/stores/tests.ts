import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from '@/utils/api';
import { useWebSocketStore } from './websocket';
import type { FlakyTest } from '@ci-monitor/shared';

export const useTestsStore = defineStore('tests', () => {
  const testResults = ref<any[]>([]);
  const flakyTests = ref<FlakyTest[]>([]);
  const summary = ref({ total: 0, passed: 0, failed: 0, skipped: 0, errored: 0 });
  const loading = ref(false);

  const wsStore = useWebSocketStore();

  function setupRealtimeUpdates() {
    wsStore.on('flaky:detected', (data: any) => {
      const existing = flakyTests.value.find((t) => t.testName === data.testName);
      if (!existing) {
        flakyTests.value.unshift(data as any);
      }
    });
  }

  async function fetchTestResults(buildId: string) {
    loading.value = true;
    try {
      const { data } = await api.get(`/tests/${buildId}`);
      testResults.value = data.results;
      summary.value = data.summary;
    } finally {
      loading.value = false;
    }
  }

  async function fetchFlakyTests(repositoryId: string) {
    loading.value = true;
    try {
      const { data } = await api.get('/tests/flaky', { params: { repository: repositoryId } });
      flakyTests.value = data;
    } finally {
      loading.value = false;
    }
  }

  async function resolveFlakyTest(testId: string) {
    await api.post(`/tests/flaky/${testId}/resolve`);
    const idx = flakyTests.value.findIndex((t) => t._id === testId);
    if (idx !== -1) {
      flakyTests.value[idx].status = 'resolved';
    }
  }

  return {
    testResults,
    flakyTests,
    summary,
    loading,
    fetchTestResults,
    fetchFlakyTests,
    resolveFlakyTest,
    setupRealtimeUpdates,
  };
});
