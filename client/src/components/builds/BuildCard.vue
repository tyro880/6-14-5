<template>
  <div class="build-card" @click="$emit('click', build)">
    <div class="card-header">
      <StatusBadge :status="build.status" />
      <span class="build-number">#{{ build.buildNumber }}</span>
      <span class="branch">{{ build.branch }}</span>
    </div>
    <div class="card-body">
      <p class="commit-msg">{{ build.commit.message || 'No commit message' }}</p>
      <div class="meta">
        <span>{{ build.commit.sha?.slice(0, 7) }}</span>
        <span v-if="build.duration">{{ formatDuration(build.duration) }}</span>
        <span>{{ timeAgo(build.createdAt) }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Build } from '@ci-monitor/shared';
import StatusBadge from '@/components/common/StatusBadge.vue';

defineProps<{ build: Build }>();
defineEmits<{ click: [build: Build] }>();

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return `${minutes}m ${rem}s`;
}

function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
</script>

<style scoped>
.build-card {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 16px;
  cursor: pointer;
  transition: border-color 0.2s;
}

.build-card:hover {
  border-color: #3b82f6;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.build-number {
  font-weight: 600;
  color: #fff;
}

.branch {
  color: #94a3b8;
  font-size: 13px;
  margin-left: auto;
  background: #374151;
  padding: 2px 8px;
  border-radius: 4px;
}

.commit-msg {
  color: #cbd5e1;
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 8px;
}

.meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #64748b;
}
</style>
