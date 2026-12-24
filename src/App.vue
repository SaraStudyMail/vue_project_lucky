<script setup> 
import { RouterLink, RouterView } from 'vue-router' 
</script> 
<template>
  <nav> 
    <RouterLink to="/">หน้าแรก</RouterLink> | 
    <RouterLink to="/about">เกี่ยวกับ</RouterLink>
  </nav>
  <main> 
    <RouterView />
  </main> 
</template>