<script setup>
import { useRoute } from 'vue-router'
const route = useRoute()
</script>

<template>
    <h1>User List</h1>
    <p>User ID: {{ route.params.id }}</p>
</template>