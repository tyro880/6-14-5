<template>
  <div class="log-viewer" ref="containerRef">
    <div class="log-toolbar">
      <input
        v-model="searchInput"
        type="text"
        placeholder="Search logs..."
        class="search-input"
        @input="handleSearch"
      />
      <span class="log-count">{{ displayedRange }} of {{ total }} lines</span>
      <label class="auto-scroll-toggle">
        <input type="checkbox" v-model="autoScroll" />
        Auto-scroll
      </label>
    </div>
    <div v-if="offset > 0" class="load-more-bar" @click="$emit('load-prev')">
      Load earlier lines...
    </div>
    <div class="log-content" ref="scrollRef" @scroll="handleScroll">
      <div :style="{ height: virtualHeight + 'px', position: 'relative' }">
        <div
          v-for="(line, i) in visibleLines"
          :key="startIndex + i"
          :style="{ position: 'absolute', top: (startIndex + i) * lineHeight + 'px', width: '100%' }"
          class="log-line"
          :class="[line.level, { highlighted: isHighlighted(startIndex + i) }]"
        >
          <span class="line-num">{{ line.lineNumber || (offset + startIndex + i + 1) }}</span>
          <span class="line-content">{{ line.content }}</span>
        </div>
      </div>
    </div>
    <div v-if="hasMore" class="load-more-bar" @click="$emit('load-next')">
      Load more lines...
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import type { LogEntry } from '@ci-monitor/shared';

const props = defineProps<{
  logs: LogEntry[];
  total: number;
  offset: number;
  hasMore: boolean;
  searchMatches?: number[];
}>();

const lineHeight = 22;
const bufferSize = 20;

const scrollRef = ref<HTMLElement | null>(null);
const containerRef = ref<HTMLElement | null>(null);
const scrollTop = ref(0);
const viewportHeight = ref(600);
const autoScroll = ref(true);
const searchInput = ref('');

const emit = defineEmits<{
  search: [query: string];
  'load-next': [];
  'load-prev': [];
}>();

const virtualHeight = computed(() => props.logs.length * lineHeight);

const displayedRange = computed(() => {
  if (props.logs.length === 0) return '0';
  const start = props.offset + 1;
  const end = props.offset + props.logs.length;
  return `${start}-${end}`;
});

const startIndex = computed(() => {
  return Math.max(0, Math.floor(scrollTop.value / lineHeight) - bufferSize);
});

const endIndex = computed(() => {
  const visibleCount = Math.ceil(viewportHeight.value / lineHeight);
  return Math.min(props.logs.length, startIndex.value + visibleCount + bufferSize * 2);
});

const visibleLines = computed(() => {
  return props.logs.slice(startIndex.value, endIndex.value);
});

function isHighlighted(index: number): boolean {
  return props.searchMatches?.includes(index) || false;
}

function handleScroll() {
  if (scrollRef.value) {
    scrollTop.value = scrollRef.value.scrollTop;
    const isAtBottom = scrollRef.value.scrollHeight - scrollRef.value.scrollTop - scrollRef.value.clientHeight < 50;
    autoScroll.value = isAtBottom;

    if (isAtBottom && props.hasMore) {
      emit('load-next');
    }
  }
}

function handleSearch() {
  emit('search', searchInput.value);
}

watch(() => props.logs.length, () => {
  if (autoScroll.value && scrollRef.value) {
    scrollRef.value.scrollTop = scrollRef.value.scrollHeight;
  }
});

onMounted(() => {
  if (scrollRef.value) {
    viewportHeight.value = scrollRef.value.clientHeight;
  }
});
</script>

<style scoped>
.log-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #0a0e14;
  border-radius: 8px;
  overflow: hidden;
}

.log-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: #1a1f2e;
  border-bottom: 1px solid #2d3748;
}

.search-input {
  flex: 1;
  background: #0f1419;
  border: 1px solid #334155;
  border-radius: 4px;
  padding: 6px 10px;
  color: #e2e8f0;
  font-size: 13px;
}

.log-count {
  font-size: 12px;
  color: #64748b;
  white-space: nowrap;
}

.auto-scroll-toggle {
  font-size: 12px;
  color: #94a3b8;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.load-more-bar {
  padding: 6px 12px;
  text-align: center;
  font-size: 12px;
  color: #3b82f6;
  background: #1a1f2e;
  cursor: pointer;
  border-bottom: 1px solid #2d3748;
}

.load-more-bar:hover {
  background: #1e293b;
}

.log-content {
  flex: 1;
  overflow-y: auto;
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  font-size: 12px;
  line-height: 22px;
}

.log-line {
  display: flex;
  padding: 0 12px;
  white-space: pre;
}

.log-line:hover {
  background: #1e293b;
}

.log-line.error {
  background: rgba(239, 68, 68, 0.1);
}

.log-line.warn {
  background: rgba(245, 158, 11, 0.05);
}

.log-line.highlighted {
  background: rgba(59, 130, 246, 0.2);
}

.line-num {
  color: #475569;
  min-width: 50px;
  text-align: right;
  margin-right: 16px;
  user-select: none;
}

.line-content {
  color: #cbd5e1;
}

.log-line.error .line-content {
  color: #f87171;
}

.log-line.warn .line-content {
  color: #fbbf24;
}
</style>
