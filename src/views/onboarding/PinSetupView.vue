<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, messageOf } from '@/api/client'
import PinPad from '@/components/PinPad.vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const first = ref('')
const pin = ref('')
const confirming = ref(false)
const error = ref('')
const loading = ref(false)

async function onComplete(value: string) {
  error.value = ''
  if (!confirming.value) {
    if (/^(\d)\1{5}$/.test(value) || '0123456789'.includes(value) || '9876543210'.includes(value)) {
      error.value = 'PIN terlalu mudah ditebak. Hindari angka berulang atau berurutan.'
      pin.value = ''
      return
    }
    first.value = value
    pin.value = ''
    confirming.value = true
    return
  }
  if (value !== first.value) {
    error.value = 'PIN tidak sama. Silakan ulangi.'
    pin.value = ''
    first.value = ''
    confirming.value = false
    return
  }
  loading.value = true
  try {
    await api.post('/auth/pin/setup', { pin: value })
    await auth.loadMe()
    router.replace('/')
  } catch (e) {
    error.value = messageOf(e)
    pin.value = ''
    confirming.value = false
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="stack" style="align-items: center; text-align: center">
    <div class="stack-sm">
      <span class="muted small" style="text-transform: uppercase; letter-spacing: .08em; font-weight: 600">Langkah 3 dari 3</span>
      <h1>{{ confirming ? 'Konfirmasi PIN' : 'Buat PIN Transaksi' }}</h1>
      <p class="muted">PIN 6 digit diperlukan untuk menyetujui setiap pembubuhan dokumen. Jangan berikan PIN kepada siapa pun.</p>
    </div>
    <PinPad v-model="pin" :disabled="loading" @complete="onComplete" />
    <div v-if="error" class="alert alert-error" role="alert" style="width: 100%">{{ error }}</div>
  </div>
</template>
