<template>
  <div class="pipeline-dag">
    <svg :width="svgWidth" :height="svgHeight" class="dag-svg">
      <defs>
        <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
          <polygon points="0 0, 10 3.5, 0 7" fill="#475569" />
        </marker>
      </defs>
      <g v-for="edge in layoutEdges" :key="`${edge.from}-${edge.to}`">
        <path
          :d="edge.path"
          fill="none"
          stroke="#475569"
          stroke-width="2"
          marker-end="url(#arrowhead)"
        />
      </g>
      <g v-for="node in layoutNodes" :key="node.id" @click="$emit('stage-click', node.id)">
        <rect
          :x="node.x"
          :y="node.y"
          :width="nodeWidth"
          :height="nodeHeight"
          :rx="6"
          :class="['stage-node', node.status]"
        />
        <text
          :x="node.x + nodeWidth / 2"
          :y="node.y + nodeHeight / 2 + 4"
          text-anchor="middle"
          class="stage-label"
        >
          {{ node.name }}
        </text>
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { PipelineStage } from '@ci-monitor/shared';

const props = defineProps<{ stages: PipelineStage[] }>();
defineEmits<{ 'stage-click': [stageId: string] }>();

const nodeWidth = 140;
const nodeHeight = 50;
const gapX = 60;
const gapY = 30;
const padding = 40;

interface LayoutNode {
  id: string;
  name: string;
  status: string;
  x: number;
  y: number;
  layer: number;
}

interface LayoutEdge {
  from: string;
  to: string;
  path: string;
}

const layoutNodes = computed<LayoutNode[]>(() => {
  if (!props.stages.length) return [];

  const layers = assignLayers(props.stages);
  const nodes: LayoutNode[] = [];

  const layerCounts = new Map<number, number>();
  for (const [, layer] of layers) {
    layerCounts.set(layer, (layerCounts.get(layer) || 0) + 1);
  }

  const layerIndices = new Map<number, number>();

  for (const stage of props.stages) {
    const layer = layers.get(stage.id) || 0;
    const idx = layerIndices.get(layer) || 0;
    layerIndices.set(layer, idx + 1);

    nodes.push({
      id: stage.id,
      name: stage.name.length > 14 ? stage.name.slice(0, 12) + '..' : stage.name,
      status: stage.status,
      x: padding + layer * (nodeWidth + gapX),
      y: padding + idx * (nodeHeight + gapY),
      layer,
    });
  }

  return nodes;
});

const layoutEdges = computed<LayoutEdge[]>(() => {
  const edges: LayoutEdge[] = [];
  const nodeMap = new Map(layoutNodes.value.map((n) => [n.id, n]));

  for (const stage of props.stages) {
    for (const dep of stage.dependsOn) {
      const from = nodeMap.get(dep);
      const to = nodeMap.get(stage.id);
      if (from && to) {
        const startX = from.x + nodeWidth;
        const startY = from.y + nodeHeight / 2;
        const endX = to.x;
        const endY = to.y + nodeHeight / 2;
        const midX = (startX + endX) / 2;
        edges.push({
          from: dep,
          to: stage.id,
          path: `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`,
        });
      }
    }
  }

  return edges;
});

const svgWidth = computed(() => {
  if (!layoutNodes.value.length) return 400;
  return Math.max(...layoutNodes.value.map((n) => n.x + nodeWidth)) + padding;
});

const svgHeight = computed(() => {
  if (!layoutNodes.value.length) return 200;
  return Math.max(...layoutNodes.value.map((n) => n.y + nodeHeight)) + padding;
});

function assignLayers(stages: PipelineStage[]): Map<string, number> {
  const layers = new Map<string, number>();
  const visited = new Set<string>();

  function dfs(stageId: string): number {
    if (layers.has(stageId)) return layers.get(stageId)!;
    if (visited.has(stageId)) return 0;
    visited.add(stageId);

    const stage = stages.find((s) => s.id === stageId);
    if (!stage || stage.dependsOn.length === 0) {
      layers.set(stageId, 0);
      return 0;
    }

    let maxLayer = 0;
    for (const dep of stage.dependsOn) {
      maxLayer = Math.max(maxLayer, dfs(dep) + 1);
    }

    layers.set(stageId, maxLayer);
    return maxLayer;
  }

  for (const stage of stages) {
    dfs(stage.id);
  }

  return layers;
}
</script>

<style scoped>
.pipeline-dag {
  overflow-x: auto;
  background: #0f172a;
  border-radius: 8px;
  padding: 16px;
}

.stage-node {
  cursor: pointer;
  transition: opacity 0.2s;
}

.stage-node.pending { fill: #374151; stroke: #6b7280; stroke-width: 1; }
.stage-node.running { fill: #1e3a5f; stroke: #3b82f6; stroke-width: 2; }
.stage-node.success { fill: #14532d; stroke: #22c55e; stroke-width: 1; }
.stage-node.failure { fill: #450a0a; stroke: #ef4444; stroke-width: 2; }
.stage-node.skipped { fill: #1f2937; stroke: #6b7280; stroke-width: 1; }

.stage-label {
  fill: #e2e8f0;
  font-size: 12px;
  font-weight: 500;
  pointer-events: none;
}
</style>
