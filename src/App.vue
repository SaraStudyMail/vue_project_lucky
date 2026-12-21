<script setup>
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <nav>
    <RouterLink to="/">หน้าแรก</RouterLink>
    |
    <RouterLink to="/about">
      เกี่ยวกับ
    </RouterLink>
  </nav>
  <main>
    <RouterView />
  </main>
</template>

<style scoped>
nav {
  display: flex;
  gap: 16px;
}
.router-link-exact-active {
  color: #42b883;
  font-weight: bold;
}
</style>
