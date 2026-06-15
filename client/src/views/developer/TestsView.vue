<template>
  <div class="tests-view">
    <h2>Test Results</h2>
    <div class="layout-grid">
      <div class="main-content">
        <div v-if="loading" class="loading">Loading...</div>
        <div v-else-if="testResults.length === 0" class="empty">No test results available</div>
        <template v-else>
          <div class="summary-bar">
            <span class="passed">{{ summary.passed }} passed</span>
            <span class="failed">{{ summary.failed }} failed</span>
            <span class="skipped">{{ summary.skipped }} skipped</span>
          </div>
          <div class="test-list">
            <div v-for="test in testResults" :key="test._id" class="test-item">
              <StatusBadge :status="test.status" />
              <span class="test-name">{{ test.name }}</span>
              <span class="test-duration">{{ test.duration }}ms</span>
            </div>
          </div>
        </template>
      </div>
      <aside class="sidebar-panel">
        <FlakyTestPanel :tests="flakyTests" @resolve="handleResolve" />
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useTestsStore } from '@/stores/tests';
import { api } from '@/utils/api';
import StatusBadge from '@/components/common/StatusBadge.vue';
import FlakyTestPanel from '@/components/tests/FlakyTestPanel.vue';

const testsStore = useTestsStore();
const { testResults, flakyTests, summary, loading } = storeToRefs(testsStore);

function handleResolve(testId: string) {
  testsStore.resolveFlakyTest(testId);
}

onMounted(async () => {
  testsStore.setupRealtimeUpdates();

  try {
    const { data } = await api.get('/builds', { params: { limit: 1 } });
    if (data.builds?.length > 0) {
      const build = data.builds[0];
      await testsStore.fetchTestResults(build._id);
      const repoId = build.repository?._id || build.repository;
      if (repoId) {
        await testsStore.fetchFlakyTests(repoId);
      }
    }
  } catch {
    // Build list may be empty on first load
  }
});
</script>

<style scoped>
.layout-grid {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 24px;
  margin-top: 16px;
}

.summary-bar {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
  font-size: 14px;
}

.passed { color: #4ade80; }
.failed { color: #f87171; }
.skipped { color: #9ca3af; }

.test-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.test-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  background: #1e293b;
  border-radius: 4px;
}

.test-name {
  flex: 1;
  font-size: 13px;
  font-family: monospace;
}

.test-duration {
  color: #64748b;
  font-size: 12px;
}

.loading,
.empty {
  padding: 40px;
  text-align: center;
  color: #64748b;
}
</style>
