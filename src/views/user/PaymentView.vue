<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api, messageOf } from '@/api/client'
import type { OrderStatusInfo } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { formatRupiah, paymentMethodLabel } from '@/utils/format'

const route = useRoute()
const id = route.params.id as string
const order = ref<OrderStatusInfo | null>(null)
const instruction = ref('')
const method = ref('')
const loading = ref(false)
const error = ref('')
// Simulasi hanya untuk backend ENVIRONMENT=local (belum ada payment gateway).
const devTools = import.meta.env.DEV || import.meta.env.VITE_DEV_TOOLS === 'true'
let poll: number | undefined

const final = computed(() => ['success', 'failed', 'expired'].includes(order.value?.status ?? ''))

async function refresh() {
  try {
    order.value = await api.get<OrderStatusInfo>(`/orders/${id}/status`)
    if (final.value) window.clearInterval(poll)
  } catch (e) {
    error.value = messageOf(e)
  }
}

onMounted(async () => {
  await refresh()
  poll = window.setInterval(() => {
    if (order.value?.status === 'pending') refresh()
  }, 3000)
})
onBeforeUnmount(() => window.clearInterval(poll))

async function pay(m: string) {
  error.value = ''
  loading.value = true
  method.value = m
  try {
    const res = await api.post<{ payment_instruction: string }>(`/orders/${id}/pay`, { payment_method: m })
    instruction.value = res.payment_instruction
    await refresh()
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
}

async function simulate(result: 'success' | 'failed') {
  error.value = ''
  try {
    order.value = await api.post<OrderStatusInfo>(`/orders/${id}/dev-simulate-payment`, { result })
  } catch (e) {
    error.value = messageOf(e)
  }
}
</script>

<template>
  <div class="narrow">
    <PageHeader title="Pembayaran" />
    <div v-if="!order && !error" class="center"><span class="spinner" /></div>
    <div v-if="error" class="alert alert-error" role="alert" style="margin-bottom: 16px">{{ error }}</div>

    <div v-if="order" class="card stack">
      <div class="row-between">
        <div>
          <p class="muted small">Total pembayaran</p>
          <p class="amount">{{ formatRupiah(order.total_amount) }}</p>
          <p class="muted small">{{ order.quantity }} e-Meterai</p>
        </div>
        <StatusBadge kind="order" :status="order.status" />
      </div>

      <template v-if="order.status === 'created'">
        <h2>Pilih metode pembayaran</h2>
        <div class="methods">
          <button v-for="(label, key) in paymentMethodLabel" :key="key" class="method" :disabled="loading" @click="pay(key)">
            <b>{{ label }}</b>
            <span class="muted small">Konfirmasi otomatis</span>
          </button>
        </div>
      </template>

      <template v-else-if="order.status === 'pending'">
        <div class="alert alert-warning">Menunggu pembayaran. Status akan diperbarui secara otomatis setelah pembayaran diterima.</div>
        <div v-if="instruction" class="instruction">
          <p class="muted small">{{ paymentMethodLabel[method] ?? 'Kode pembayaran' }}</p>
          <p class="mono code">{{ instruction }}</p>
        </div>
        <div class="row"><span class="spinner" /><span class="muted small">Memeriksa status pembayaran…</span></div>
        <div v-if="devTools" class="dev">
          <p class="small"><b>Mode pengembangan.</b> Payment gateway belum terhubung; gunakan simulasi berikut.</p>
          <div class="row">
            <button class="btn btn-secondary btn-sm" @click="simulate('success')">Simulasikan pembayaran berhasil</button>
            <button class="btn btn-ghost btn-sm" @click="simulate('failed')">Simulasikan pembayaran gagal</button>
          </div>
        </div>
      </template>

      <template v-else-if="order.status === 'success'">
        <div class="alert alert-success" role="status">Pembayaran berhasil. Saldo Anda bertambah {{ order.quantity }} e-Meterai.</div>
        <div class="row">
          <RouterLink to="/dokumen?unggah=1" class="btn btn-primary">Bubuhkan Dokumen</RouterLink>
          <RouterLink to="/" class="btn btn-secondary">Kembali ke Beranda</RouterLink>
        </div>
      </template>

      <template v-else>
        <div class="alert alert-error">
          {{ order.status === 'expired' ? 'Batas waktu pembayaran telah berakhir.' : 'Pembayaran tidak berhasil.' }} Saldo Anda tidak berubah.
        </div>
        <RouterLink to="/beli" class="btn btn-primary">Buat Pesanan Baru</RouterLink>
      </template>
    </div>
  </div>
</template>

<style scoped>
.narrow { max-width: 620px; }
.amount { font-size: 28px; font-weight: 800; color: var(--green-800); }
.methods { display: grid; gap: 10px; }
.method { text-align: left; display: flex; justify-content: space-between; align-items: center; padding: 16px; border: 1px solid var(--border); border-radius: var(--radius-md); background: #fff; cursor: pointer; font: inherit; }
.method:hover:not(:disabled) { border-color: var(--green-800); background: var(--green-50); }
.instruction { background: var(--bg); border-radius: var(--radius-md); padding: 14px; }
.code { font-size: 22px; font-weight: 700; letter-spacing: .06em; }
.dev { border: 1px dashed var(--warning); border-radius: var(--radius-md); padding: 12px; background: var(--warning-bg); display: flex; flex-direction: column; gap: 8px; }
</style>
