<script setup lang="ts">
defineProps<{ title: string; description?: string }>()
</script>

<template>
  <div class="empty">
    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 3h8l5 5v13H6z" stroke="#b3b8b4" stroke-width="1.5" stroke-linejoin="round" />
      <path d="M14 3v5h5" stroke="#b3b8b4" stroke-width="1.5" stroke-linejoin="round" />
    </svg>
    <h3>{{ title }}</h3>
    <p v-if="description" class="muted small">{{ description }}</p>
    <slot />
  </div>
</template>

<style scoped>
.empty { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px; padding: 40px 16px; }
</style>
