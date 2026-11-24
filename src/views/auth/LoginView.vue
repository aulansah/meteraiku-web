<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { messageOf } from '@/api/client'
import { nextStepFor, useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const phone = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')
const expired = route.query.sesi === 'berakhir'
const resetDone = route.query.reset === 'berhasil'

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.login(phone.value.trim(), password.value)
    const target = typeof route.query.lanjut === 'string' && route.query.lanjut.startsWith('/') ? route.query.lanjut : null
    router.replace(target && auth.me?.status === 'verified' ? target : nextStepFor(auth.me!))
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="stack" @submit.prevent="submit">
    <div class="stack-sm">
      <h1>Masuk</h1>
      <p class="muted">Masuk untuk melanjutkan pembubuhan dokumen Anda.</p>
    </div>
    <div v-if="expired" class="alert alert-warning">Sesi Anda telah berakhir. Silakan masuk kembali.</div>
    <div v-if="resetDone" class="alert alert-success">Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru.</div>
    <div class="field">
      <label for="phone">Nomor Telepon</label>
      <input id="phone" v-model="phone" class="input" type="tel" inputmode="tel" autocomplete="username" placeholder="08xxxxxxxxxx" required />
    </div>
    <div class="field">
      <label for="password">Kata Sandi</label>
      <input id="password" v-model="password" class="input" type="password" autocomplete="current-password" required />
    </div>
    <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>
    <button class="btn btn-primary btn-block" type="submit" :disabled="loading">{{ loading ? 'Memproses…' : 'Masuk' }}</button>
    <div class="row-between small">
      <RouterLink to="/lupa-kata-sandi">Lupa kata sandi?</RouterLink>
      <span>Belum memiliki akun? <RouterLink to="/daftar">Daftar</RouterLink></span>
    </div>
  </form>
</template>
