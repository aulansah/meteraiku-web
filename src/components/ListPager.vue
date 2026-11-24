<script setup lang="ts">
import { computed } from 'vue'
import type { ListMeta } from '@/api/types'

const props = defineProps<{ meta: ListMeta }>()
const emit = defineEmits<{ change: [number] }>()
const from = computed(() => (props.meta.total === 0 ? 0 : props.meta.offset + 1))
const to = computed(() => Math.min(props.meta.offset + props.meta.limit, props.meta.total))
</script>

<template>
  <div class="pager">
    <span class="muted small">Menampilkan {{ from }}–{{ to }} dari {{ meta.total }}</span>
    <div class="row">
      <button class="btn btn-secondary btn-sm" :disabled="meta.offset === 0" @click="emit('change', Math.max(0, meta.offset - meta.limit))">
        Sebelumnya
      </button>
      <button class="btn btn-secondary btn-sm" :disabled="to >= meta.total" @click="emit('change', meta.offset + meta.limit)">
        Berikutnya
      </button>
    </div>
  </div>
</template>

<style scoped>
.pager { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px; border-top: 1px solid var(--border); flex-wrap: wrap; }
</style>
