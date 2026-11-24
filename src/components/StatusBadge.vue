<script setup lang="ts">
import { computed } from 'vue'
import { statusLabel } from '@/utils/format'

const props = defineProps<{ kind: 'document' | 'order' | 'stamp' | 'user' | 'verification'; status: string }>()
const label = computed(() => statusLabel(props.kind, props.status))
</script>

<template>
  <span class="badge" :class="`badge-${label.tone}`">{{ label.text }}</span>
</template>
