import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from '@/utils/api';
import type { ImpactNode } from '@ci-monitor/shared';

export interface GraphNode {
  id: string;
  name: string;
  fullName: string;
  provider: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: string;
}

export const useDependenciesStore = defineStore('dependencies', () => {
  const nodes = ref<GraphNode[]>([]);
  const edges = ref<GraphEdge[]>([]);
  const impact = ref<ImpactNode[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function fetchGraph() {
    loading.value = true;
    error.value = null;
    try {
      const { data } = await api.get('/dependencies/graph');
      nodes.value = data.nodes;
      edges.value = data.edges;
    } catch (err: any) {
      error.value = err.message || 'Failed to fetch graph';
    } finally {
      loading.value = false;
    }
  }

  async function fetchImpact(repoId: string) {
    try {
      const { data } = await api.get(`/dependencies/${repoId}/impact`);
      impact.value = data;
    } catch (err: any) {
      error.value = err.message || 'Failed to fetch impact';
    }
  }

  async function createDependency(sourceRepository: string, targetRepository: string, dependencyType: string) {
    try {
      await api.post('/dependencies', { sourceRepository, targetRepository, dependencyType });
      await fetchGraph();
    } catch (err: any) {
      error.value = err.message || 'Failed to create dependency';
      throw err;
    }
  }

  async function deleteDependency(id: string) {
    try {
      await api.delete(`/dependencies/${id}`);
      await fetchGraph();
    } catch (err: any) {
      error.value = err.message || 'Failed to delete dependency';
    }
  }

  return {
    nodes,
    edges,
    impact,
    loading,
    error,
    fetchGraph,
    fetchImpact,
    createDependency,
    deleteDependency,
  };
});
