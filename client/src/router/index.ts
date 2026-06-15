import { createRouter, createWebHistory } from 'vue-router';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/dev/dashboard',
    },
    {
      path: '/dev',
      component: () => import('@/layouts/DeveloperLayout.vue'),
      children: [
        { path: 'dashboard', name: 'dev-dashboard', component: () => import('@/views/developer/DashboardView.vue') },
        { path: 'builds', name: 'dev-builds', component: () => import('@/views/developer/BuildsView.vue') },
        { path: 'builds/compare', name: 'dev-compare', component: () => import('@/views/developer/CompareView.vue') },
        { path: 'builds/:id', name: 'dev-build-detail', component: () => import('@/views/developer/PipelineView.vue') },
        { path: 'builds/:id/logs', name: 'dev-logs', component: () => import('@/views/developer/LogsView.vue') },
        { path: 'tests', name: 'dev-tests', component: () => import('@/views/developer/TestsView.vue') },
      ],
    },
    {
      path: '/ops',
      component: () => import('@/layouts/OperationsLayout.vue'),
      children: [
        { path: 'overview', name: 'ops-overview', component: () => import('@/views/operations/OverviewView.vue') },
        { path: 'health', name: 'ops-health', component: () => import('@/views/operations/HealthView.vue') },
        { path: 'alerts', name: 'ops-alerts', component: () => import('@/views/operations/AlertsView.vue') },
        { path: 'bottlenecks', name: 'ops-bottlenecks', component: () => import('@/views/operations/BottleneckView.vue') },
        { path: 'impact', name: 'ops-impact', component: () => import('@/views/operations/ImpactView.vue') },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFound.vue'),
    },
  ],
});
