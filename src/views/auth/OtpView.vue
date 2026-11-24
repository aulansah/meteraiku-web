<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, messageOf } from '@/api/client'
import { nextStepFor, useAuthStore } from '@/stores/auth'
import { maskPhone } from '@/utils/format'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const phone = (route.query.nomor as string) || auth.me?.phone_number || ''
const code = ref('')
const loading = ref(false)
const error = ref('')
const info = ref('')
const devCode = ref(sessionStorage.getItem('mk_dev_otp') ?? '')
const cooldown = ref(30)
let timer: number | undefined

onMounted(() => {
  timer = window.setInterval(() => {
    if (cooldown.value > 0) cooldown.value--
  }, 1000)
})
onBeforeUnmount(() => window.clearInterval(timer))

async function verify() {
  error.value = ''
  loading.value = true
  try {
    await api.post('/auth/otp/verify', { phone_number: phone, otp_code: code.value.trim() })
    sessionStorage.removeItem('mk_dev_otp')
    const me = await auth.loadMe()
    router.replace(me ? nextStepFor(me) : '/masuk')
  } catch (e) {
    error.value = messageOf(e)
    code.value = ''
  } finally {
    loading.value = false
  }
}

async function resend() {
  error.value = ''
  info.value = ''
  try {
    const res = await api.post<{ dev_otp_code?: string }>('/auth/otp/send', { phone_number: phone, purpose: 'register' })
    devCode.value = res.dev_otp_code ?? ''
    info.value = 'Kode verifikasi baru telah dikirim.'
    cooldown.value = 30
  } catch (e) {
    error.value = messageOf(e)
  }
}
</script>

<template>
  <form class="stack" @submit.prevent="verify">
    <div class="stack-sm">
      <h1>Verifikasi Nomor Telepon</h1>
      <p class="muted">Masukkan 6 digit kode yang dikirim ke {{ maskPhone(phone) }}. Kode berlaku selama 5 menit.</p>
    </div>
    <div v-if="devCode" class="alert alert-info">Mode pengembangan — kode verifikasi: <b class="mono">{{ devCode }}</b></div>
    <div class="field">
      <label for="otp">Kode Verifikasi</label>
      <input id="otp" v-model="code" class="input mono otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required />
    </div>
    <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>
    <div v-if="info" class="alert alert-success">{{ info }}</div>
    <button class="btn btn-primary btn-block" type="submit" :disabled="loading || code.length !== 6">{{ loading ? 'Memverifikasi…' : 'Verifikasi' }}</button>
    <button class="btn btn-ghost" type="button" :disabled="cooldown > 0" @click="resend">
      {{ cooldown > 0 ? `Kirim ulang kode dalam ${cooldown} detik` : 'Kirim ulang kode' }}
    </button>
  </form>
</template>

<style scoped>
.otp { font-size: 22px; letter-spacing: .5em; text-align: center; }
</style>
