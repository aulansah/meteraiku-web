<script setup lang="ts">
/** Papan PIN 6 digit; juga menerima ketikan dari keyboard. */
import { onBeforeUnmount, onMounted } from 'vue'

const props = defineProps<{ modelValue: string; disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [string]; complete: [string] }>()

function press(d: string) {
  if (props.disabled || props.modelValue.length >= 6) return
  const next = props.modelValue + d
  emit('update:modelValue', next)
  if (next.length === 6) emit('complete', next)
}
function back() {
  if (!props.disabled) emit('update:modelValue', props.modelValue.slice(0, -1))
}
function onKey(e: KeyboardEvent) {
  if (/^[0-9]$/.test(e.key)) press(e.key)
  else if (e.key === 'Backspace') back()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="pinpad">
    <div class="dots" role="status" :aria-label="`${modelValue.length} dari 6 digit terisi`">
      <span v-for="i in 6" :key="i" class="dot" :class="{ filled: i <= modelValue.length }" />
    </div>
    <div class="keys">
      <button v-for="d in ['1', '2', '3', '4', '5', '6', '7', '8', '9']" :key="d" type="button" class="key" :disabled="disabled" @click="press(d)">
        {{ d }}
      </button>
      <span />
      <button type="button" class="key" :disabled="disabled" @click="press('0')">0</button>
      <button type="button" class="key" :disabled="disabled" aria-label="Hapus" @click="back">⌫</button>
    </div>
  </div>
</template>

<style scoped>
.pinpad { display: flex; flex-direction: column; align-items: center; gap: 22px; }
.dots { display: flex; gap: 14px; }
.dot { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--green-800); }
.dot.filled { background: var(--green-800); }
.keys { display: grid; grid-template-columns: repeat(3, 72px); gap: 10px; }
.key { height: 52px; border-radius: var(--radius-md); border: 1px solid var(--border); background: #fff; font: 600 20px var(--font); cursor: pointer; }
.key:hover:not(:disabled) { background: var(--green-50); }
</style>
