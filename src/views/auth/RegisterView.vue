<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, messageOf } from '@/api/client'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const phone = ref('')
const password = ref('')
const confirm = ref('')
const agree = ref(false)
const loading = ref(false)
const error = ref('')

const mismatch = computed(() => confirm.value.length > 0 && confirm.value !== password.value)

async function submit() {
  error.value = ''
  if (password.value.length < 8) {
    error.value = 'Kata sandi minimal 8 karakter.'
    return
  }
  if (mismatch.value) {
    error.value = 'Konfirmasi kata sandi tidak sesuai.'
    return
  }
  loading.value = true
  try {
    const res = await api.post<{ dev_otp_code?: string }>('/auth/register', {
      phone_number: phone.value.trim(),
      password: password.value,
    })
    await auth.login(phone.value.trim(), password.value)
    const query: Record<string, string> = { nomor: phone.value.trim() }
    if (res.dev_otp_code) sessionStorage.setItem('mk_dev_otp', res.dev_otp_code)
    router.replace({ path: '/verifikasi-otp', query })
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
      <h1>Buat Akun</h1>
      <p class="muted">Daftarkan nomor telepon Anda untuk mulai membubuhkan dokumen.</p>
    </div>
    <div class="field">
      <label for="phone">Nomor Telepon</label>
      <input id="phone" v-model="phone" class="input" type="tel" inputmode="tel" autocomplete="tel" placeholder="08xxxxxxxxxx" required />
      <span class="hint">Kode verifikasi akan dikirim ke nomor ini.</span>
    </div>
    <div class="field">
      <label for="password">Kata Sandi</label>
      <input id="password" v-model="password" class="input" type="password" autocomplete="new-password" minlength="8" required />
      <span class="hint">Minimal 8 karakter.</span>
    </div>
    <div class="field">
      <label for="confirm">Konfirmasi Kata Sandi</label>
      <input id="confirm" v-model="confirm" class="input" type="password" autocomplete="new-password" :aria-invalid="mismatch" required />
    </div>
    <label class="row small">
      <input v-model="agree" type="checkbox" />
      <span>Saya menyetujui Syarat & Ketentuan serta Kebijakan Privasi MeteraiKu.</span>
    </label>
    <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>
    <button class="btn btn-primary btn-block" type="submit" :disabled="loading || !agree">{{ loading ? 'Memproses…' : 'Daftar' }}</button>
    <p class="small">Sudah memiliki akun? <RouterLink to="/masuk">Masuk</RouterLink></p>
  </form>
</template>
