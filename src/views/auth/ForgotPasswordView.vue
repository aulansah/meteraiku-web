<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, messageOf } from '@/api/client'

const router = useRouter()
const phone = ref('')
const code = ref('')
const password = ref('')
const sent = ref(false)
const loading = ref(false)
const error = ref('')
const devCode = ref('')

async function send() {
  error.value = ''
  loading.value = true
  try {
    const res = await api.post<{ dev_otp_code?: string }>('/auth/password/forgot', { phone_number: phone.value.trim() })
    devCode.value = res.dev_otp_code ?? ''
    sent.value = true
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
}

async function reset() {
  error.value = ''
  if (password.value.length < 8) {
    error.value = 'Kata sandi minimal 8 karakter.'
    return
  }
  loading.value = true
  try {
    await api.post('/auth/password/reset', { phone_number: phone.value.trim(), otp_code: code.value.trim(), new_password: password.value })
    router.replace({ path: '/masuk', query: { reset: 'berhasil' } })
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="stack" @submit.prevent="sent ? reset() : send()">
    <div class="stack-sm">
      <h1>Atur Ulang Kata Sandi</h1>
      <p class="muted">
        {{ sent ? 'Apabila nomor terdaftar, kode verifikasi telah dikirim. Masukkan kode dan kata sandi baru Anda.' : 'Masukkan nomor telepon akun Anda untuk menerima kode verifikasi.' }}
      </p>
    </div>
    <div class="field">
      <label for="phone">Nomor Telepon</label>
      <input id="phone" v-model="phone" class="input" type="tel" :disabled="sent" required />
    </div>
    <template v-if="sent">
      <div v-if="devCode" class="alert alert-info">Mode pengembangan — kode verifikasi: <b class="mono">{{ devCode }}</b></div>
      <div class="field">
        <label for="code">Kode Verifikasi</label>
        <input id="code" v-model="code" class="input mono" inputmode="numeric" maxlength="6" required />
      </div>
      <div class="field">
        <label for="password">Kata Sandi Baru</label>
        <input id="password" v-model="password" class="input" type="password" autocomplete="new-password" minlength="8" required />
        <span class="hint">Minimal 8 karakter. Seluruh sesi aktif akan diakhiri.</span>
      </div>
    </template>
    <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>
    <button class="btn btn-primary btn-block" type="submit" :disabled="loading">
      {{ loading ? 'Memproses…' : sent ? 'Simpan Kata Sandi Baru' : 'Kirim Kode' }}
    </button>
    <RouterLink to="/masuk" class="small">Kembali ke halaman masuk</RouterLink>
  </form>
</template>
