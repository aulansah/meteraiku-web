<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { api, messageOf } from '@/api/client'
import type { AdminOrder, ListMeta } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import ListPager from '@/components/ListPager.vue'
import { formatDate, formatRupiah, paymentMethodLabel } from '@/utils/format'

const filters = [
  { value: '', label: 'Semua' },
  { value: 'success', label: 'Lunas' },
  { value: 'pending', label: 'Menunggu pembayaran' },
  { value: 'failed', label: 'Gagal' },
  { value: 'expired', label: 'Kedaluwarsa' },
]
const status = ref('')
const items = ref<AdminOrder[]>([])
const meta = ref<ListMeta>({ total: 0, limit: 20, offset: 0 })
const loading = ref(true)
const error = ref('')

async function load(offset = 0) {
  loading.value = true
  error.value = ''
  try {
    const qs = new URLSearchParams({ limit: '20', offset: String(offset) })
    if (status.value) qs.set('status', status.value)
    const res = await api.list<AdminOrder>(`/admin/orders?${qs}`)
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
    <PageHeader title="Pesanan" subtitle="Seluruh pesanan pembelian e-Meterai." />
    <div class="tabs" style="margin-bottom: 16px">
      <button v-for="f in filters" :key="f.value" class="tab" :aria-pressed="status === f.value" @click="status = f.value">{{ f.label }}</button>
    </div>
    <div v-if="error" class="alert alert-error" style="margin-bottom: 16px">{{ error }}</div>
    <div class="card-flat">
      <div v-if="loading" class="center"><span class="spinner" /></div>
      <EmptyState v-else-if="items.length === 0" title="Tidak ada pesanan" />
      <template v-else>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Waktu</th><th>Pengguna</th><th>Jumlah</th><th>Total</th><th>Metode</th><th>Status</th></tr></thead>
            <tbody>
              <tr v-for="o in items" :key="o.id">
                <td>{{ formatDate(o.created_at) }}</td>
                <td class="mono">{{ o.phone_number }}</td>
                <td>{{ o.quantity }}</td>
                <td>{{ formatRupiah(o.total_amount) }}</td>
                <td>{{ o.payment_method ? paymentMethodLabel[o.payment_method] ?? o.payment_method : '—' }}</td>
                <td><StatusBadge kind="order" :status="o.status" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <ListPager :meta="meta" @change="load" />
      </template>
    </div>
  </div>
</template>
