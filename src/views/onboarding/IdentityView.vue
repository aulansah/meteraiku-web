<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, messageOf } from '@/api/client'
import type { IdentityStatus } from '@/api/types'
import { nextStepFor, useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const status = ref<IdentityStatus | null>(null)
const ktp = ref<File | null>(null)
const selfie = ref<File | null>(null)
const ktpUrl = ref('')
const selfieUrl = ref('')
const loading = ref(false)
const error = ref('')
let poll: number | undefined

const inReview = computed(() => status.value?.verification_status === 'submitted' || status.value?.verification_status === 'in_review')
const rejected = computed(() => status.value?.verification_status === 'rejected')
const MAX = 5 * 1024 * 1024

async function load() {
  status.value = await api.get<IdentityStatus>('/identity/status')
  if (status.value.status === 'verified') {
    const me = await auth.loadMe()
    if (me) router.replace(nextStepFor(me))
  }
}

onMounted(async () => {
  await load().catch(() => {})
  // Saat menunggu tinjauan, periksa status berkala agar alur berlanjut otomatis.
  poll = window.setInterval(() => {
    if (inReview.value) load().catch(() => {})
  }, 10_000)
})
onBeforeUnmount(() => {
  window.clearInterval(poll)
  if (ktpUrl.value) URL.revokeObjectURL(ktpUrl.value)
  if (selfieUrl.value) URL.revokeObjectURL(selfieUrl.value)
})

function pick(kind: 'ktp' | 'selfie', e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0] ?? null
  error.value = ''
  if (file && !['image/jpeg', 'image/png'].includes(file.type)) {
    error.value = 'Foto harus berformat JPEG atau PNG.'
    return
  }
  if (file && file.size > MAX) {
    error.value = 'Ukuran foto maksimal 5 MB.'
    return
  }
  const url = file ? URL.createObjectURL(file) : ''
  if (kind === 'ktp') {
    if (ktpUrl.value) URL.revokeObjectURL(ktpUrl.value)
    ktp.value = file
    ktpUrl.value = url
  } else {
    if (selfieUrl.value) URL.revokeObjectURL(selfieUrl.value)
    selfie.value = file
    selfieUrl.value = url
  }
}

async function submit() {
  if (!ktp.value || !selfie.value) return
  error.value = ''
  loading.value = true
  try {
    const form = new FormData()
    form.append('ktp_image', ktp.value)
    form.append('selfie_image', selfie.value)
    const res = await api.upload<{ status: string }>('/identity/verify', form)
    if (res.status === 'approved') {
      const me = await auth.loadMe()
      router.replace(me ? nextStepFor(me) : '/')
      return
    }
    await load()
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
}

async function logout() {
  await auth.logout()
  router.replace('/masuk')
}
</script>

<template>
  <div class="stack">
    <div class="stack-sm">
      <span class="step muted small">Langkah 2 dari 3</span>
      <h1>Verifikasi Identitas</h1>
      <p class="muted">Verifikasi identitas diperlukan sebelum Anda dapat membubuhkan dokumen. Data Anda disimpan secara terlindungi.</p>
    </div>

    <div v-if="inReview" class="card stack-sm" role="status">
      <h2>Pengajuan sedang ditinjau</h2>
      <p class="muted">Kami sedang memeriksa foto KTP dan swafoto Anda. Halaman ini akan diperbarui secara otomatis setelah peninjauan selesai.</p>
      <div class="row"><span class="spinner" /> <span class="small muted">Menunggu hasil peninjauan…</span></div>
    </div>

    <form v-else class="stack" @submit.prevent="submit">
      <div v-if="rejected" class="alert alert-error" role="alert">
        Pengajuan sebelumnya ditolak. <span v-if="status?.rejection_reason">Alasan: {{ status.rejection_reason }}.</span> Silakan ajukan ulang.
      </div>
      <div class="uploads">
        <label class="upload">
          <input type="file" accept="image/jpeg,image/png" class="sr-only" data-testid="ktp-input" @change="pick('ktp', $event)" />
          <img v-if="ktpUrl" :src="ktpUrl" alt="Pratinjau foto KTP" />
          <span v-else class="placeholder">Unggah foto KTP</span>
          <span class="caption">Foto KTP</span>
        </label>
        <label class="upload">
          <input type="file" accept="image/jpeg,image/png" class="sr-only" data-testid="selfie-input" @change="pick('selfie', $event)" />
          <img v-if="selfieUrl" :src="selfieUrl" alt="Pratinjau swafoto" />
          <span v-else class="placeholder">Unggah swafoto bersama KTP</span>
          <span class="caption">Swafoto</span>
        </label>
      </div>
      <p class="hint">Format JPEG atau PNG, maksimal 5 MB per foto. Pastikan seluruh data pada KTP terbaca jelas.</p>
      <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>
      <button class="btn btn-primary btn-block" type="submit" :disabled="loading || !ktp || !selfie">{{ loading ? 'Mengirim…' : 'Kirim untuk Verifikasi' }}</button>
    </form>
    <button class="btn btn-ghost" @click="logout">Keluar</button>
  </div>
</template>

<style scoped>
.uploads { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.upload { position: relative; aspect-ratio: 4 / 3; border: 1.5px dashed var(--border); border-radius: var(--radius-md); background: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; overflow: hidden; }
.upload:hover { border-color: var(--green-800); }
.upload img { width: 100%; height: 100%; object-fit: cover; }
.placeholder { font-size: 13px; color: var(--text-2); text-align: center; padding: 12px; }
.caption { position: absolute; left: 8px; bottom: 8px; background: rgba(18, 53, 41, .85); color: #fff; font-size: 11.5px; padding: 2px 8px; border-radius: 999px; }
.step { text-transform: uppercase; letter-spacing: .08em; font-weight: 600; }
</style>
