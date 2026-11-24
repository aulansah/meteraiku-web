<script setup lang="ts">
withDefaults(defineProps<{ light?: boolean }>(), { light: false })
</script>

<template>
  <span class="brand" :class="{ light }">
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#123529" />
      <rect x="3" y="3" width="26" height="26" rx="5" fill="none" stroke="#C9A24B" stroke-width="2" />
      <path d="M10 22V10l6 7 6-7v12" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <span>Meterai<b>Ku</b></span>
  </span>
</template>

<style scoped>
.brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 700; font-size: 18px; color: var(--green-900); }
.brand b { color: var(--gold-500); }
.brand.light { color: #fff; }
</style>
