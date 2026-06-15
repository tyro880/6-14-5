<template>
  <span class="status-badge" :class="status">{{ status }}</span>
</template>

<script setup lang="ts">
defineProps<{ status: string }>();
</script>

<style scoped>
.status-badge {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
}

.queued { background: #374151; color: #9ca3af; }
.running { background: #1e3a5f; color: #60a5fa; }
.success { background: #14532d; color: #4ade80; }
.failure { background: #450a0a; color: #f87171; }
.cancelled { background: #3f3f46; color: #a1a1aa; }
.passed { background: #14532d; color: #4ade80; }
.failed { background: #450a0a; color: #f87171; }
.skipped { background: #374151; color: #9ca3af; }
.pending { background: #374151; color: #9ca3af; }
</style>
