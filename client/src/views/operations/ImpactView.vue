<template>
  <div class="impact-view">
    <header class="view-header">
      <h1>Build Impact Analysis</h1>
      <p class="subtitle">Visualize inter-repository dependencies and cascading failure impact</p>
    </header>

    <div v-if="loading" class="loading">Loading dependency graph...</div>

    <template v-else>
      <section class="graph-section">
        <h2>Dependency Graph</h2>
        <div v-if="nodes.length === 0" class="empty">
          No dependencies configured. Add repository dependencies to visualize impact.
        </div>
        <DependencyGraph
          v-else
          :nodes="graphNodes"
          :edges="edges"
          :selected-node="selectedRepo"
          :impacted-nodes="impactedNodeIds"
          @node-click="onNodeClick"
        />
      </section>

      <section v-if="selectedRepo" class="impact-panel">
        <h2>Downstream Impact: {{ selectedRepoName }}</h2>
        <div v-if="impact.length === 0" class="no-impact">
          No downstream dependencies affected.
        </div>
        <div v-else class="impact-list">
          <div class="impact-stats">
            <div class="stat">
              <span class="stat-value">{{ impact.length }}</span>
              <span class="stat-label">Impacted Repos</span>
            </div>
            <div class="stat">
              <span class="stat-value">{{ maxDepth }}</span>
              <span class="stat-label">Max Depth</span>
            </div>
            <div class="stat">
              <span class="stat-value">{{ totalFailedBuilds }}</span>
              <span class="stat-label">Failed Builds (24h)</span>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Repository</th>
                <th>Depth</th>
                <th>Last Status</th>
                <th>Failed Builds (24h)</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="node in impact" :key="node.repositoryId">
                <td>{{ node.repositoryName }}</td>
                <td>{{ node.depth }}</td>
                <td>
                  <span :class="['status', node.lastBuildStatus || 'unknown']">
                    {{ node.lastBuildStatus || 'no builds' }}
                  </span>
                </td>
                <td>{{ node.affectedBuilds }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="add-dependency">
        <h2>Manage Dependencies</h2>
        <div class="add-form">
          <select v-model="newDep.source">
            <option value="">Source (upstream)</option>
            <option v-for="repo in repositories" :key="repo._id" :value="repo._id">
              {{ repo.fullName }}
            </option>
          </select>
          <span class="arrow">→</span>
          <select v-model="newDep.target">
            <option value="">Target (downstream)</option>
            <option v-for="repo in repositories" :key="repo._id" :value="repo._id">
              {{ repo.fullName }}
            </option>
          </select>
          <select v-model="newDep.type">
            <option value="build_triggers">Build Triggers</option>
            <option value="artifact_depends">Artifact Depends</option>
            <option value="deploy_after">Deploy After</option>
          </select>
          <button @click="addDependency" :disabled="!canAdd">Add</button>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useDependenciesStore } from '@/stores/dependencies';
import DependencyGraph from '@/components/dependencies/DependencyGraph.vue';
import { api } from '@/utils/api';
import type { ImpactNode } from '@ci-monitor/shared';

const depsStore = useDependenciesStore();
const { nodes, edges, impact, loading } = storeToRefs(depsStore);

const repositories = ref<Array<{ _id: string; fullName: string }>>([]);
const selectedRepo = ref<string | null>(null);
const selectedRepoName = ref('');

const newDep = ref({ source: '', target: '', type: 'build_triggers' });

const graphNodes = computed(() =>
  nodes.value.map((n) => ({
    ...n,
    status: impact.value.find((i) => i.repositoryId === n.id)?.lastBuildStatus || undefined,
  }))
);

const impactedNodeIds = computed(() => impact.value.map((i) => i.repositoryId));
const maxDepth = computed(() => Math.max(0, ...impact.value.map((i) => i.depth)));
const totalFailedBuilds = computed(() => impact.value.reduce((sum, i) => sum + i.affectedBuilds, 0));
const canAdd = computed(() => newDep.value.source && newDep.value.target && newDep.value.source !== newDep.value.target);

onMounted(async () => {
  await depsStore.fetchGraph();
  const { data } = await api.get('/repositories');
  repositories.value = data;
});

function onNodeClick(nodeId: string) {
  selectedRepo.value = nodeId;
  const node = nodes.value.find((n) => n.id === nodeId);
  selectedRepoName.value = node?.name || nodeId;
  depsStore.fetchImpact(nodeId);
}

async function addDependency() {
  if (!canAdd.value) return;
  try {
    await depsStore.createDependency(newDep.value.source, newDep.value.target, newDep.value.type);
    newDep.value = { source: '', target: '', type: 'build_triggers' };
  } catch {
    // error handled by store
  }
}
</script>

<style scoped>
.impact-view {
  padding: 24px;
  max-width: 1400px;
  margin: 0 auto;
}

.view-header h1 {
  font-size: 1.5rem;
  margin-bottom: 4px;
}

.subtitle {
  color: #666;
  font-size: 0.9rem;
}

.loading, .empty, .no-impact {
  text-align: center;
  padding: 48px;
  color: #666;
}

.graph-section, .impact-panel, .add-dependency {
  margin: 24px 0;
}

h2 {
  font-size: 1.1rem;
  margin-bottom: 12px;
}

.impact-stats {
  display: flex;
  gap: 24px;
  margin-bottom: 16px;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-value {
  font-size: 1.5rem;
  font-weight: 700;
  color: #2d3748;
}

.stat-label {
  font-size: 0.75rem;
  color: #718096;
  text-transform: uppercase;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

th, td {
  padding: 10px 12px;
  text-align: left;
  border-bottom: 1px solid #eee;
}

th {
  font-weight: 600;
  background: #f9fafb;
}

.status {
  padding: 2px 8px;
  border-radius: 3px;
  font-size: 0.8rem;
}

.status.success { background: #c6f6d5; color: #22543d; }
.status.failure { background: #fed7d7; color: #742a2a; }
.status.running { background: #bee3f8; color: #2a4365; }
.status.unknown { background: #edf2f7; color: #4a5568; }

.add-form {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.add-form select {
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.875rem;
}

.add-form button {
  padding: 8px 16px;
  background: #4299e1;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.add-form button:disabled {
  background: #a0aec0;
  cursor: not-allowed;
}

.arrow {
  font-size: 1.2rem;
  color: #666;
}
</style>
