<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, messageOf } from '@/api/client'
import type { DocumentItem } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import { formatDate, formatSize } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const filters = [
  { value: '', label: 'Semua' },
  { value: 'uploaded', label: 'Belum dibubuhi' },
  { value: 'completed', label: 'Selesai' },
  { value: 'failed', label: 'Gagal' },
]
const active = ref('')
const docs = ref<DocumentItem[]>([])
const loading = ref(true)
const uploading = ref(false)
const error = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const MAX = 10 * 1024 * 1024

async function load() {
  loading.value = true
  error.value = ''
  try {
    docs.value = await api.get<DocumentItem[]>(`/documents${active.value ? `?status=${active.value}` : ''}`)
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await load()
  if (route.query.unggah) fileInput.value?.click()
})
watch(active, load)

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  error.value = ''
  if (file.type && file.type !== 'application/pdf') {
    error.value = 'Hanya dokumen PDF yang dapat diunggah.'
    return
  }
  if (file.size > MAX) {
    error.value = 'Ukuran dokumen maksimal 10 MB.'
    return
  }
  uploading.value = true
  try {
    const form = new FormData()
    form.append('file', file)
    const doc = await api.upload<DocumentItem>('/documents', form)
    router.push(`/dokumen/${doc.id}/bubuhkan`)
  } catch (err) {
    error.value = messageOf(err)
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader title="Dokumen" subtitle="Dokumen PDF yang Anda unggah dan hasil pembubuhannya.">
      <button class="btn btn-primary" :disabled="uploading" @click="fileInput?.click()">{{ uploading ? 'Mengunggah…' : 'Unggah Dokumen' }}</button>
      <input ref="fileInput" type="file" accept="application/pdf" class="sr-only" data-testid="pdf-input" @change="onFile" />
    </PageHeader>
    <div class="tabs" style="margin-bottom: 16px">
      <button v-for="f in filters" :key="f.value" class="tab" :aria-pressed="active === f.value" @click="active = f.value">{{ f.label }}</button>
    </div>
    <div v-if="error" class="alert alert-error" role="alert" style="margin-bottom: 16px">{{ error }}</div>
    <div class="card-flat">
      <div v-if="loading" class="center"><span class="spinner" /></div>
      <EmptyState v-else-if="docs.length === 0" title="Tidak ada dokumen" description="Unggah dokumen PDF (maksimal 10 MB) untuk mulai membubuhkan stempel." />
      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>Nama Dokumen</th><th>Halaman</th><th>Ukuran</th><th>Diunggah</th><th>Status</th></tr>
          </thead>
          <tbody>
            <tr v-for="d in docs" :key="d.id" class="clickable" @click="router.push(`/dokumen/${d.id}`)">
              <td><RouterLink :to="`/dokumen/${d.id}`" @click.stop>{{ d.file_name }}</RouterLink></td>
              <td>{{ d.page_count }}</td>
              <td>{{ formatSize(d.file_size) }}</td>
              <td>{{ formatDate(d.created_at) }}</td>
              <td><StatusBadge kind="document" :status="d.status" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
