<template>
  <router-view />
</template>

<script setup lang="ts">
import { useWebSocketStore } from '@/stores/websocket';
import { onMounted } from 'vue';

const wsStore = useWebSocketStore();

onMounted(() => {
  wsStore.connect();
});
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  background: #0f1419;
  color: #e1e8ed;
  line-height: 1.6;
}

a {
  color: #1da1f2;
  text-decoration: none;
}
</style>
