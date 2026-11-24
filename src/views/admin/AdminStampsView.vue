<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { api, messageOf } from '@/api/client'
import type { AdminStamp, ListMeta } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import ListPager from '@/components/ListPager.vue'
import { formatDate } from '@/utils/format'

const filters = [
  { value: '', label: 'Semua' },
  { value: 'success', label: 'Berhasil' },
  { value: 'failed', label: 'Gagal' },
  { value: 'processing', label: 'Sedang diproses' },
]
const status = ref('')
const items = ref<AdminStamp[]>([])
const meta = ref<ListMeta>({ total: 0, limit: 20, offset: 0 })
const loading = ref(true)
const error = ref('')

async function load(offset = 0) {
  loading.value = true
  error.value = ''
  try {
    const qs = new URLSearchParams({ limit: '20', offset: String(offset) })
    if (status.value) qs.set('status', status.value)
    const res = await api.list<AdminStamp>(`/admin/stamps?${qs}`)
    items.value = res.data
    meta.value = res.meta
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
}
onMounted(() => load())
watch(status, () => load())
</script>

<template>
  <div>
    <PageHeader title="Pembubuhan" subtitle="Riwayat pembubuhan stempel seluruh pengguna." />
    <div class="tabs" style="margin-bottom: 16px">
      <button v-for="f in filters" :key="f.value" class="tab" :aria-pressed="status === f.value" @click="status = f.value">{{ f.label }}</button>
    </div>
    <div v-if="error" class="alert alert-error" style="margin-bottom: 16px">{{ error }}</div>
    <div class="card-flat">
      <div v-if="loading" class="center"><span class="spinner" /></div>
      <EmptyState v-else-if="items.length === 0" title="Belum ada pembubuhan" />
      <template v-else>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Waktu</th><th>Dokumen</th><th>Pengguna</th><th>Halaman</th><th>Kode Verifikasi</th><th>Status</th></tr></thead>
            <tbody>
              <tr v-for="s in items" :key="s.id">
                <td>{{ formatDate(s.created_at) }}</td>
                <td>{{ s.file_name }}</td>
                <td class="mono">{{ s.phone_number }}</td>
                <td>{{ s.page_number }}</td>
                <td>
                  <a v-if="s.public_code" :href="`/v/${s.public_code}`" target="_blank" rel="noopener" class="mono">{{ s.public_code }}</a>
                  <span v-else class="muted small">{{ s.failure_reason ?? '—' }}</span>
                </td>
                <td><StatusBadge kind="stamp" :status="s.status" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <ListPager :meta="meta" @change="load" />
      </template>
    </div>
  </div>
</template>
