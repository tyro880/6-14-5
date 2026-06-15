<template>
  <div class="dependency-graph" ref="chartRef">
    <v-chart :option="chartOption" class="chart" autoresize @click="handleClick" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import VChart from 'vue-echarts';

interface GraphNode {
  id: string;
  name: string;
  fullName: string;
  provider: string;
  status?: string;
}

interface GraphEdge {
  source: string;
  target: string;
  type: string;
}

const props = defineProps<{
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNode?: string | null;
  impactedNodes?: string[];
}>();

const emit = defineEmits<{
  (e: 'node-click', nodeId: string): void;
}>();

function getNodeColor(node: GraphNode): string {
  if (props.impactedNodes?.includes(node.id)) return '#e53e3e';
  if (node.id === props.selectedNode) return '#d69e2e';
  if (node.status === 'success') return '#38a169';
  if (node.status === 'failure') return '#e53e3e';
  if (node.status === 'running') return '#4299e1';
  return '#a0aec0';
}

function getEdgeColor(edge: GraphEdge): string {
  if (edge.type === 'build_triggers') return '#4299e1';
  if (edge.type === 'artifact_depends') return '#9f7aea';
  return '#ed8936';
}

const chartOption = computed(() => ({
  tooltip: {
    trigger: 'item',
    formatter: (params: any) => {
      if (params.dataType === 'node') {
        return `<strong>${params.data.name}</strong><br/>Provider: ${params.data.provider || 'N/A'}`;
      }
      if (params.dataType === 'edge') {
        return `${params.data.source} → ${params.data.target}<br/>Type: ${params.data.type || 'dependency'}`;
      }
      return '';
    },
  },
  legend: {
    data: ['build_triggers', 'artifact_depends', 'deploy_after'],
    bottom: 10,
  },
  series: [{
    type: 'graph',
    layout: 'force',
    roam: true,
    draggable: true,
    force: {
      repulsion: 300,
      gravity: 0.1,
      edgeLength: [100, 200],
    },
    label: {
      show: true,
      position: 'bottom',
      fontSize: 11,
    },
    edgeSymbol: ['none', 'arrow'],
    edgeSymbolSize: [0, 8],
    data: props.nodes.map((node) => ({
      id: node.id,
      name: node.name,
      provider: node.provider,
      symbolSize: node.id === props.selectedNode ? 50 : 35,
      itemStyle: { color: getNodeColor(node) },
      label: { color: '#333' },
    })),
    edges: props.edges.map((edge) => ({
      source: edge.source,
      target: edge.target,
      type: edge.type,
      lineStyle: {
        color: getEdgeColor(edge),
        width: 2,
        curveness: 0.2,
      },
    })),
  }],
}));

function handleClick(params: any) {
  if (params.dataType === 'node') {
    emit('node-click', params.data.id);
  }
}
</script>

<style scoped>
.dependency-graph {
  width: 100%;
  height: 100%;
  min-height: 400px;
}

.chart {
  width: 100%;
  height: 500px;
}
</style>
