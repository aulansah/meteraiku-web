<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { api, messageOf } from '@/api/client'
import type { AdminVerification, ListMeta } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import ListPager from '@/components/ListPager.vue'
import { formatDate, maskPhone } from '@/utils/format'

const filters = [
  { value: 'pending', label: 'Menunggu tinjauan' },
  { value: 'approved', label: 'Disetujui' },
  { value: 'rejected', label: 'Ditolak' },
  { value: '', label: 'Semua' },
]
const status = ref('pending')
const items = ref<AdminVerification[]>([])
const meta = ref<ListMeta>({ total: 0, limit: 20, offset: 0 })
const loading = ref(true)
const error = ref('')
const notice = ref('')

const selected = ref<AdminVerification | null>(null)
const images = ref<{ ktp: string; selfie: string }>({ ktp: '', selfie: '' })
const rejecting = ref(false)
const reason = ref('')
const acting = ref(false)
const actionError = ref('')

async function load(offset = 0) {
  loading.value = true
  error.value = ''
  try {
    const qs = new URLSearchParams({ limit: '20', offset: String(offset) })
    if (status.value) qs.set('status', status.value)
    const res = await api.list<AdminVerification>(`/admin/identity-verifications?${qs}`)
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

function revoke() {
  for (const u of Object.values(images.value)) if (u) URL.revokeObjectURL(u)
  images.value = { ktp: '', selfie: '' }
}
onBeforeUnmount(revoke)

async function open(v: AdminVerification) {
  selected.value = v
  rejecting.value = false
  reason.value = ''
  actionError.value = ''
  revoke()
  try {
    const [k, s] = await Promise.all([
      api.blob(`/admin/identity-verifications/${v.id}/ktp`),
      api.blob(`/admin/identity-verifications/${v.id}/selfie`),
    ])
    images.value = { ktp: URL.createObjectURL(k), selfie: URL.createObjectURL(s) }
  } catch (e) {
    actionError.value = messageOf(e)
  }
}
function close() {
  selected.value = null
  revoke()
}

const isPending = (v: AdminVerification) => v.status === 'submitted' || v.status === 'in_review'

async function approve() {
  if (!selected.value) return
  await act(`/admin/identity-verifications/${selected.value.id}/approve`, undefined, 'Pengajuan telah disetujui.')
}
async function reject() {
  if (!selected.value) return
  const r = reason.value.trim()
  if (r.length < 5) {
    actionError.value = 'Alasan penolakan minimal 5 karakter.'
    return
  }
  await act(`/admin/identity-verifications/${selected.value.id}/reject`, { reason: r }, 'Pengajuan telah ditolak.')
}
async function act(path: string, body: unknown, msg: string) {
  acting.value = true
  actionError.value = ''
  try {
    await api.post(path, body)
    notice.value = `${msg} Pengguna ${maskPhone(selected.value!.phone_number)} telah diberi notifikasi.`
    close()
    await load(meta.value.offset)
  } catch (e) {
    actionError.value = messageOf(e)
  } finally {
    acting.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader title="Verifikasi Identitas" subtitle="Tinjau foto KTP dan swafoto yang diajukan pengguna." />
    <div class="tabs" style="margin-bottom: 16px">
      <button v-for="f in filters" :key="f.value" class="tab" :aria-pressed="status === f.value" @click="status = f.value">{{ f.label }}</button>
    </div>
    <div v-if="notice" class="alert alert-success" role="status" style="margin-bottom: 16px">{{ notice }}</div>
    <div v-if="error" class="alert alert-error" style="margin-bottom: 16px">{{ error }}</div>

    <div class="card-flat">
      <div v-if="loading" class="center"><span class="spinner" /></div>
      <EmptyState v-else-if="items.length === 0" title="Tidak ada pengajuan" description="Belum ada pengajuan pada kategori ini." />
      <template v-else>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Pengguna</th><th>Diajukan</th><th>Status</th><th>Keterangan</th><th /></tr></thead>
            <tbody>
              <tr v-for="v in items" :key="v.id">
                <td class="mono">{{ v.phone_number }}</td>
                <td>{{ formatDate(v.created_at) }}</td>
                <td><StatusBadge kind="verification" :status="v.status" /></td>
                <td class="small muted">{{ v.rejection_reason ?? (v.reviewed_at ? `Ditinjau ${formatDate(v.reviewed_at)}` : '—') }}</td>
                <td class="right"><button class="btn btn-secondary btn-sm" :data-testid="`review-${v.phone_number}`" @click="open(v)">{{ isPending(v) ? 'Tinjau' : 'Lihat' }}</button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <ListPager :meta="meta" @change="load" />
      </template>
    </div>

    <div v-if="selected" class="backdrop" @click.self="close">
      <div class="modal card stack" role="dialog" aria-modal="true" aria-labelledby="rv-title">
        <div class="row-between">
          <div>
            <h2 id="rv-title">Tinjau Pengajuan</h2>
            <p class="muted small">{{ selected.phone_number }} · diajukan {{ formatDate(selected.created_at) }}</p>
          </div>
          <button class="btn btn-ghost btn-sm" aria-label="Tutup" @click="close">Tutup</button>
        </div>
        <div class="photos">
          <figure>
            <img v-if="images.ktp" :src="images.ktp" alt="Foto KTP" />
            <div v-else class="ph"><span class="spinner" /></div>
            <figcaption>Foto KTP</figcaption>
          </figure>
          <figure>
            <img v-if="images.selfie" :src="images.selfie" alt="Swafoto dengan KTP" />
            <div v-else class="ph"><span class="spinner" /></div>
            <figcaption>Swafoto dengan KTP</figcaption>
          </figure>
        </div>
        <div v-if="actionError" class="alert alert-error" role="alert">{{ actionError }}</div>

        <template v-if="isPending(selected)">
          <div v-if="rejecting" class="field">
            <label for="reason">Alasan penolakan</label>
            <textarea id="reason" v-model="reason" class="input" rows="3" maxlength="300" placeholder="Contoh: Foto KTP buram sehingga data tidak terbaca." />
            <p class="hint">Alasan ini ditampilkan kepada pengguna agar dapat mengajukan ulang.</p>
          </div>
          <div class="row" style="justify-content: flex-end">
            <template v-if="!rejecting">
              <button class="btn btn-danger" :disabled="acting" @click="rejecting = true">Tolak</button>
              <button class="btn btn-primary" :disabled="acting" data-testid="approve" @click="approve">Setujui</button>
            </template>
            <template v-else>
              <button class="btn btn-ghost" :disabled="acting" @click="rejecting = false">Batal</button>
              <button class="btn btn-danger" :disabled="acting" data-testid="confirm-reject" @click="reject">Tolak Pengajuan</button>
            </template>
          </div>
        </template>
        <p v-else class="muted small">Pengajuan ini telah ditinjau<template v-if="selected.reviewed_at"> pada {{ formatDate(selected.reviewed_at) }}</template>.</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.right { text-align: right; }
.backdrop { position: fixed; inset: 0; background: rgba(18, 53, 41, .45); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 50; }
.modal { width: min(820px, 100%); max-height: calc(100vh - 32px); overflow: auto; }
.photos { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
@media (max-width: 640px) { .photos { grid-template-columns: 1fr; } }
figure { margin: 0; display: flex; flex-direction: column; gap: 6px; }
figure img, .ph { width: 100%; aspect-ratio: 4 / 3; object-fit: contain; background: var(--bg); border-radius: var(--radius-md); border: 1px solid var(--border); }
.ph { display: flex; align-items: center; justify-content: center; }
figcaption { font-size: 13px; color: var(--text-2); }
</style>
