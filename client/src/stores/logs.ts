import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '@/utils/api';
import { useWebSocketStore } from './websocket';
import type { LogEntry } from '@ci-monitor/shared';

const MAX_BUFFER_SIZE = 5000;
const PAGE_SIZE = 500;

export const useLogsStore = defineStore('logs', () => {
  const logs = ref<LogEntry[]>([]);
  const searchResults = ref<LogEntry[]>([]);
  const loading = ref(false);
  const total = ref(0);
  const searchQuery = ref('');
  const currentOffset = ref(0);
  const hasMore = ref(false);

  const wsStore = useWebSocketStore();

  function setupRealtimeUpdates(buildId: string) {
    wsStore.followLogs(buildId);
    wsStore.on('log:lines', (data: any) => {
      if (data.buildId === buildId) {
        const newLines = data.lines.map((l: any) => ({
          ...l,
          build: buildId,
          stage: data.stage,
          job: data.job,
        }));
        logs.value.push(...newLines);
        total.value += newLines.length;

        // Cap buffer to prevent memory overflow
        if (logs.value.length > MAX_BUFFER_SIZE) {
          const overflow = logs.value.length - MAX_BUFFER_SIZE;
          logs.value.splice(0, overflow);
          currentOffset.value += overflow;
        }
      }
    });
  }

  async function fetchLogs(buildId: string, options?: { stage?: string; job?: string; offset?: number }) {
    loading.value = true;
    try {
      const offset = options?.offset ?? 0;
      const { data } = await api.get(`/logs/${buildId}`, {
        params: { ...options, offset, limit: PAGE_SIZE }
      });
      logs.value = data.logs;
      total.value = data.total;
      currentOffset.value = offset;
      hasMore.value = offset + data.logs.length < data.total;
    } finally {
      loading.value = false;
    }
  }

  async function fetchMoreLogs(buildId: string, direction: 'next' | 'prev', options?: { stage?: string; job?: string }) {
    const nextOffset = direction === 'next'
      ? currentOffset.value + logs.value.length
      : Math.max(0, currentOffset.value - PAGE_SIZE);

    loading.value = true;
    try {
      const { data } = await api.get(`/logs/${buildId}`, {
        params: { ...options, offset: nextOffset, limit: PAGE_SIZE }
      });

      if (direction === 'next') {
        // Append and trim front
        logs.value.push(...data.logs);
        if (logs.value.length > MAX_BUFFER_SIZE) {
          const overflow = logs.value.length - MAX_BUFFER_SIZE;
          logs.value.splice(0, overflow);
          currentOffset.value += overflow;
        }
      } else {
        // Prepend and trim back
        logs.value.unshift(...data.logs);
        currentOffset.value = nextOffset;
        if (logs.value.length > MAX_BUFFER_SIZE) {
          logs.value.splice(MAX_BUFFER_SIZE);
        }
      }
      total.value = data.total;
      hasMore.value = currentOffset.value + logs.value.length < data.total;
    } finally {
      loading.value = false;
    }
  }

  async function searchLogs(buildId: string, query: string) {
    searchQuery.value = query;
    if (!query) {
      searchResults.value = [];
      return;
    }
    loading.value = true;
    try {
      const { data } = await api.get(`/logs/${buildId}/search`, {
        params: { query, limit: 200 }
      });
      searchResults.value = data.results;
    } finally {
      loading.value = false;
    }
  }

  function cleanup(buildId: string) {
    wsStore.unfollowLogs(buildId);
    logs.value = [];
    searchResults.value = [];
    total.value = 0;
    currentOffset.value = 0;
    hasMore.value = false;
  }

  return {
    logs,
    searchResults,
    loading,
    total,
    searchQuery,
    currentOffset,
    hasMore,
    fetchLogs,
    fetchMoreLogs,
    searchLogs,
    setupRealtimeUpdates,
    cleanup,
  };
});
