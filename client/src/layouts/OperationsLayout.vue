<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="logo">
        <h1>CI Monitor</h1>
        <span class="badge ops">OPS</span>
      </div>
      <nav>
        <router-link to="/ops/overview" class="nav-item">
          <span class="icon">&#9632;</span> Overview
        </router-link>
        <router-link to="/ops/health" class="nav-item">
          <span class="icon">&#9829;</span> Health
        </router-link>
        <router-link to="/ops/alerts" class="nav-item">
          <span class="icon">&#9888;</span> Alerts
        </router-link>
      </nav>
      <div class="nav-footer">
        <router-link to="/dev/dashboard" class="nav-item switch">
          Switch to Dev View
        </router-link>
      </div>
    </aside>
    <main class="content">
      <header class="topbar">
        <div class="connection-status" :class="{ connected: wsStore.connected }">
          {{ wsStore.connected ? 'Live' : 'Disconnected' }}
        </div>
      </header>
      <div class="page">
        <router-view />
      </div>
    </main>
    <AlertToast />
  </div>
</template>

<script setup lang="ts">
import { useWebSocketStore } from '@/stores/websocket';
import AlertToast from '@/components/alerts/AlertToast.vue';

const wsStore = useWebSocketStore();
</script>

<style scoped>
.layout {
  display: flex;
  min-height: 100vh;
}

.sidebar {
  width: 240px;
  background: #1a1f2e;
  padding: 20px 0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #2d3748;
}

.logo {
  padding: 0 20px 20px;
  border-bottom: 1px solid #2d3748;
  display: flex;
  align-items: center;
  gap: 8px;
}

.logo h1 {
  font-size: 18px;
  color: #fff;
}

.badge.ops {
  background: #f59e0b;
  color: #000;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 600;
}

nav {
  flex: 1;
  padding: 16px 0;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 20px;
  color: #94a3b8;
  transition: all 0.2s;
}

.nav-item:hover,
.nav-item.router-link-active {
  color: #fff;
  background: #2d3748;
}

.nav-footer {
  padding: 16px 0;
  border-top: 1px solid #2d3748;
}

.switch {
  font-size: 13px;
}

.content {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.topbar {
  height: 48px;
  padding: 0 24px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  border-bottom: 1px solid #2d3748;
}

.connection-status {
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 12px;
  background: #dc2626;
  color: #fff;
}

.connection-status.connected {
  background: #16a34a;
}

.page {
  flex: 1;
  padding: 24px;
  overflow-y: auto;
}
</style>
