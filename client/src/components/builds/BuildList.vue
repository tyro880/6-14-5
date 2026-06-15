<template>
  <div class="build-list">
    <div v-if="loading" class="loading">Loading builds...</div>
    <div v-else-if="builds.length === 0" class="empty">No builds found</div>
    <BuildCard
      v-for="build in builds"
      :key="build._id"
      :build="build"
      @click="handleClick"
    />
  </div>
</template>

<script setup lang="ts">
import type { Build } from '@ci-monitor/shared';
import BuildCard from './BuildCard.vue';
import { useRouter } from 'vue-router';

defineProps<{ builds: Build[]; loading: boolean }>();

const router = useRouter();

function handleClick(build: Build) {
  router.push({ name: 'dev-build-detail', params: { id: build._id } });
}
</script>

<style scoped>
.build-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.loading,
.empty {
  padding: 40px;
  text-align: center;
  color: #64748b;
}
</style>
