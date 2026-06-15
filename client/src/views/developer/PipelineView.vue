<template>
  <div class="pipeline-view">
    <div v-if="loading" class="loading">Loading...</div>
    <template v-else-if="currentBuild">
      <div class="build-header">
        <h2>Build #{{ currentBuild.buildNumber }}</h2>
        <StatusBadge :status="currentBuild.status" />
        <span class="branch">{{ currentBuild.branch }}</span>
        <router-link :to="{ name: 'dev-logs', params: { id: currentBuild._id } }" class="logs-link">
          View Logs
        </router-link>
      </div>
      <div class="commit-info">
        <code>{{ currentBuild.commit.sha?.slice(0, 7) }}</code>
        {{ currentBuild.commit.message }}
      </div>
      <h3>Pipeline</h3>
      <PipelineDAG :stages="currentBuild.stages" @stage-click="handleStageClick" />
      <h3>Stages</h3>
      <div class="stages-list">
        <div v-for="stage in currentBuild.stages" :key="stage.id" class="stage-row">
          <StatusBadge :status="stage.status" />
          <span class="stage-name">{{ stage.name }}</span>
          <span v-if="stage.duration" class="stage-duration">{{ formatDuration(stage.duration) }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useBuildsStore } from '@/stores/builds';
import PipelineDAG from '@/components/pipeline/PipelineDAG.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';

const route = useRoute();
const router = useRouter();
const buildsStore = useBuildsStore();
const { currentBuild, loading } = storeToRefs(buildsStore);

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function handleStageClick(stageId: string) {
  router.push({ name: 'dev-logs', params: { id: route.params.id }, query: { stage: stageId } });
}

onMounted(() => {
  buildsStore.fetchBuild(route.params.id as string);
});
</script>

<style scoped>
.build-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.branch {
  background: #374151;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 13px;
}

.logs-link {
  margin-left: auto;
  background: #374151;
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 13px;
}

.commit-info {
  color: #94a3b8;
  font-size: 14px;
  margin-bottom: 24px;
}

.commit-info code {
  background: #374151;
  padding: 2px 6px;
  border-radius: 3px;
  margin-right: 8px;
}

h3 {
  margin: 20px 0 12px;
}

.stages-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stage-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: #1e293b;
  border-radius: 6px;
}

.stage-name {
  flex: 1;
}

.stage-duration {
  color: #64748b;
  font-size: 13px;
}

.loading {
  padding: 40px;
  text-align: center;
  color: #64748b;
}
</style>
