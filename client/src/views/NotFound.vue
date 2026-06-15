<template>
  <div class="not-found">
    <h1>404</h1>
    <p>Page not found</p>
    <router-link to="/dev/dashboard" class="back-link">Back to Dashboard</router-link>
  </div>
</template>

<style scoped>
.not-found {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 80vh;
  text-align: center;
}

.not-found h1 {
  font-size: 72px;
  color: #64748b;
  margin-bottom: 8px;
}

.not-found p {
  color: #94a3b8;
  margin-bottom: 24px;
}

.back-link {
  color: #3b82f6;
  text-decoration: none;
  padding: 8px 16px;
  border: 1px solid #3b82f6;
  border-radius: 4px;
}
</style>
