<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { api, messageOf } from '@/api/client'
import type { AdminUser, ListMeta } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import ListPager from '@/components/ListPager.vue'
import { formatDate } from '@/utils/format'

const statuses = [
  { value: '', label: 'Semua status' },
  { value: 'verified', label: 'Terverifikasi' },
  { value: 'pending_verification', label: 'Menunggu verifikasi identitas' },
  { value: 'unverified', label: 'Nomor belum diverifikasi' },
  { value: 'suspended', label: 'Ditangguhkan' },
]
const q = ref('')
const status = ref('')
const items = ref<AdminUser[]>([])
const meta = ref<ListMeta>({ total: 0, limit: 20, offset: 0 })
const loading = ref(true)
const error = ref('')
const notice = ref('')
const confirmTarget = ref<AdminUser | null>(null)
const acting = ref(false)

async function load(offset = 0) {
  loading.value = true
  error.value = ''
  try {
    const qs = new URLSearchParams({ limit: '20', offset: String(offset) })
    if (q.value.trim()) qs.set('q', q.value.trim())
    if (status.value) qs.set('status', status.value)
    const res = await api.list<AdminUser>(`/admin/users?${qs}`)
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

async function toggle(u: AdminUser) {
  acting.value = true
  error.value = ''
  const suspend = u.status !== 'suspended'
  try {
    await api.post(`/admin/users/${u.id}/${suspend ? 'suspend' : 'activate'}`)
    notice.value = suspend
      ? `Akun ${u.phone_number} telah ditangguhkan dan seluruh sesinya diakhiri.`
      : `Akun ${u.phone_number} telah diaktifkan kembali.`
    confirmTarget.value = null
    await load(meta.value.offset)
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    acting.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader title="Pengguna" subtitle="Cari pengguna dan kelola status akun." />
    <form class="filters" @submit.prevent="load()">
      <input v-model="q" class="input" type="search" placeholder="Cari nomor telepon" aria-label="Cari nomor telepon" />
      <select v-model="status" class="input" aria-label="Filter status">
        <option v-for="s in statuses" :key="s.value" :value="s.value">{{ s.label }}</option>
      </select>
      <button class="btn btn-primary">Cari</button>
    </form>
    <div v-if="notice" class="alert alert-success" role="status" style="margin-bottom: 16px">{{ notice }}</div>
    <div v-if="error" class="alert alert-error" style="margin-bottom: 16px">{{ error }}</div>
    <div class="card-flat">
      <div v-if="loading" class="center"><span class="spinner" /></div>
      <EmptyState v-else-if="items.length === 0" title="Pengguna tidak ditemukan" />
      <template v-else>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Nomor Telepon</th><th>Status</th><th>Saldo</th><th>Dokumen</th><th>Terdaftar</th><th /></tr></thead>
            <tbody>
              <tr v-for="u in items" :key="u.id">
                <td class="mono">{{ u.phone_number }} <span v-if="u.role === 'admin'" class="badge badge-info">Admin</span></td>
                <td><StatusBadge kind="user" :status="u.status" /></td>
                <td>{{ u.balance }}</td>
                <td>{{ u.documents }}</td>
                <td>{{ formatDate(u.created_at) }}</td>
                <td class="right">
                  <template v-if="u.role !== 'admin'">
                    <button v-if="u.status === 'suspended'" class="btn btn-secondary btn-sm" :disabled="acting" @click="toggle(u)">Aktifkan</button>
                    <button v-else class="btn btn-danger btn-sm" :disabled="acting" :data-testid="`suspend-${u.phone_number}`" @click="confirmTarget = u">Tangguhkan</button>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ListPager :meta="meta" @change="load" />
      </template>
    </div>

    <div v-if="confirmTarget" class="backdrop" @click.self="confirmTarget = null">
      <div class="modal card stack" role="alertdialog" aria-modal="true" aria-labelledby="sp-title">
        <h2 id="sp-title">Tangguhkan akun?</h2>
        <p>Akun <b class="mono">{{ confirmTarget.phone_number }}</b> tidak akan dapat masuk dan seluruh sesi aktifnya akan diakhiri. Saldo dan dokumen pengguna tetap tersimpan.</p>
        <div class="row" style="justify-content: flex-end">
          <button class="btn btn-ghost" :disabled="acting" @click="confirmTarget = null">Batal</button>
          <button class="btn btn-danger" :disabled="acting" data-testid="confirm-suspend" @click="toggle(confirmTarget)">Tangguhkan</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.filters { display: grid; grid-template-columns: 1fr 260px auto; gap: 10px; margin-bottom: 16px; }
@media (max-width: 720px) { .filters { grid-template-columns: 1fr; } }
.right { text-align: right; }
.backdrop { position: fixed; inset: 0; background: rgba(18, 53, 41, .45); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 50; }
.modal { width: min(460px, 100%); }
</style>
