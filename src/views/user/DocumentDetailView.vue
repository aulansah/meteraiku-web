<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api, ApiError, messageOf } from '@/api/client'
import type { DocumentItem, StampResult } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import StampMark from '@/components/StampMark.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { formatDate, formatSize } from '@/utils/format'

const route = useRoute()
const id = route.params.id as string
const justStamped = route.query.baru === '1'
const doc = ref<DocumentItem | null>(null)
const stamp = ref<StampResult | null>(null)
const error = ref('')
const downloading = ref(false)
const copied = ref(false)

const completed = computed(() => doc.value?.status === 'completed' && !!stamp.value?.verify_url)

async function load() {
  error.value = ''
  try {
    doc.value = await api.get<DocumentItem>(`/documents/${id}`)
    try {
      stamp.value = await api.get<StampResult>(`/documents/${id}/stamp-status`)
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) throw e
      stamp.value = null
    }
  } catch (e) {
    error.value = messageOf(e)
  }
}
onMounted(load)

async function download() {
  if (!doc.value) return
  downloading.value = true
  try {
    const blob = await api.blob(`/documents/${id}/file?variant=stamped`)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = doc.value.file_name.replace(/\.pdf$/i, '') + '-bermeterai.pdf'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    downloading.value = false
  }
}

async function copyLink() {
  if (!stamp.value?.verify_url) return
  try {
    await navigator.clipboard.writeText(stamp.value.verify_url)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    /* clipboard tidak tersedia */
  }
}
</script>

<template>
  <div>
    <PageHeader :title="doc?.file_name ?? 'Detail Dokumen'" :subtitle="doc ? `${doc.page_count} halaman · ${formatSize(doc.file_size)} · diunggah ${formatDate(doc.created_at)}` : ''">
      <RouterLink to="/dokumen" class="btn btn-ghost">Kembali</RouterLink>
    </PageHeader>
    <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>
    <div v-if="!doc && !error" class="center"><span class="spinner" /></div>

    <template v-if="doc">
      <div v-if="justStamped && completed" class="alert alert-success" role="status" style="margin-bottom: 16px">Dokumen berhasil dibubuhi.</div>

      <div v-if="completed" class="grid-2">
        <div class="card proof">
          <StampMark :width="220" :verify-url="stamp!.verify_url" :code="stamp!.public_code" />
          <button class="btn btn-ghost btn-sm" @click="copyLink">{{ copied ? 'Tautan disalin' : 'Salin tautan verifikasi' }}</button>
        </div>
        <div class="card stack">
          <div class="row-between"><h2>Bukti Pembubuhan</h2><StatusBadge kind="document" :status="doc.status" /></div>
          <dl class="meta">
            <div><dt>Kode verifikasi</dt><dd class="mono" data-testid="public-code">{{ stamp!.public_code }}</dd></div>
            <div><dt>Dibubuhkan</dt><dd>{{ formatDate(doc.updated_at) }}</dd></div>
            <div v-if="doc.stamped_sha256"><dt>Sidik jari berkas (SHA-256)</dt><dd class="mono hash">{{ doc.stamped_sha256 }}</dd></div>
          </dl>
          <button class="btn btn-primary" :disabled="downloading" @click="download">{{ downloading ? 'Mengunduh…' : 'Unduh Dokumen' }}</button>
          <p class="hint">
            Kode QR juga tertanam pada dokumen. Siapa pun dapat memindainya untuk memeriksa catatan pembubuhan di MeteraiKu.
            Pemeriksaan ini tidak menggantikan verifikasi keabsahan meterai resmi.
          </p>
        </div>
      </div>

      <div v-else-if="doc.status === 'stamping_in_progress'" class="card stack-sm">
        <div class="row"><span class="spinner" /><h2>Sedang diproses</h2></div>
        <p class="muted">Dokumen sedang dibubuhi. Muat ulang halaman ini dalam beberapa saat.</p>
        <button class="btn btn-secondary" style="align-self: flex-start" @click="load">Muat Ulang</button>
      </div>

      <div v-else class="card stack">
        <div v-if="doc.status === 'failed'" class="alert alert-error">
          {{ stamp?.failure_reason ?? 'Pembubuhan sebelumnya gagal' }}. Saldo Anda tidak terpotong.
        </div>
        <p class="muted">Dokumen ini belum dibubuhi stempel.</p>
        <RouterLink :to="`/dokumen/${id}/bubuhkan`" class="btn btn-primary" style="align-self: flex-start">
          {{ doc.status === 'failed' ? 'Bubuhkan Ulang' : 'Bubuhkan Stempel' }}
        </RouterLink>
      </div>
    </template>
  </div>
</template>

<style scoped>
.proof { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.meta { margin: 0; display: flex; flex-direction: column; gap: 12px; }
.meta dt { font-size: 12.5px; color: var(--text-2); }
.meta dd { margin: 2px 0 0; font-weight: 600; }
.hash { font-size: 12px; word-break: break-all; font-weight: 500; }
</style>
