<script setup>
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <v-app>
    <v-app-bar elevation="2">
      <v-container fluid class="d-flex align-center">
        <v-app-bar-title class="flex-0-0 mr-8">
          grammy
        </v-app-bar-title>
        <div class="d-flex align-center ga-5">
          <RouterLink to="/">หน้าแรก</RouterLink>
          <RouterLink to="/about">เกี่ยวกับ</RouterLink>
          <RouterLink to="/contact">ติดต่อ</RouterLink>
        </div>
        <div class="d-flex align-center ga-2 ml-auto">
          <v-btn to="/login" variant="text">
            เข้าสู้ระบบ
          </v-btn>
          <v-btn to="/register" variant="text">
            สมัครสมาชิก
          </v-btn>
        </div>
      </v-container>
    </v-app-bar>
    <v-main>
      <RouterView></RouterView>
    </v-main>
  </v-app>
</template>

<style scoped>
  a{
    text-decoration: none;
    color:aqua;
  }
  a:hover{
    color: rgb(130, 238, 153);
  }
  .router-link-active{
    color:rgb(255, 48, 186);
    font-weight: bold;
    background-color: chocolate;
  }
  .app-bar{
    background: #3F5EFB;
    background: radial-gradient(circle, rgba(63, 94, 251, 1) 0%, rgba(252, 70, 107, 1) 100%);
  }
</style>
