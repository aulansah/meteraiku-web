<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, messageOf, newIdempotencyKey } from '@/api/client'
import type { Order } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import { formatRupiah } from '@/utils/format'
import { SERVICE_FEE, UNIT_PRICE } from '@/utils/stamp'

const router = useRouter()
const quantity = ref(1)
const loading = ref(false)
const error = ref('')
// Satu kunci per niat membeli: klik ganda / ulang setelah gangguan jaringan
// mengembalikan pesanan yang sama, bukan membuat pesanan baru.
let key = newIdempotencyKey('order')
let keyFor = quantity.value

const subtotal = computed(() => quantity.value * UNIT_PRICE)
const total = computed(() => subtotal.value + SERVICE_FEE)

function setQty(n: number) {
  quantity.value = Math.min(100, Math.max(1, Math.round(n) || 1))
}

async function submit() {
  error.value = ''
  loading.value = true
  if (keyFor !== quantity.value) {
    key = newIdempotencyKey('order')
    keyFor = quantity.value
  }
  try {
    const order = await api.post<Order>('/orders', { quantity: quantity.value }, { 'Idempotency-Key': key })
    router.push(`/pembayaran/${order.id}`)
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader title="Beli e-Meterai" subtitle="Saldo akan bertambah setelah pembayaran dikonfirmasi." />
    <div class="grid-2">
      <div class="card stack">
        <h2>Jumlah</h2>
        <div class="qty">
          <button class="btn btn-secondary" type="button" aria-label="Kurangi" :disabled="quantity <= 1" @click="setQty(quantity - 1)">−</button>
          <input v-model.number="quantity" class="input mono" type="number" min="1" max="100" aria-label="Jumlah e-Meterai" @change="setQty(quantity)" />
          <button class="btn btn-secondary" type="button" aria-label="Tambah" :disabled="quantity >= 100" @click="setQty(quantity + 1)">+</button>
        </div>
        <div class="presets">
          <button v-for="n in [1, 5, 10, 20]" :key="n" type="button" class="tab" :aria-pressed="quantity === n" @click="setQty(n)">{{ n }}</button>
        </div>
        <p class="hint">Maksimal 100 e-Meterai per transaksi. Satu e-Meterai digunakan untuk satu kali pembubuhan.</p>
      </div>
      <div class="card stack">
        <h2>Ringkasan</h2>
        <dl class="summary">
          <div><dt>Harga satuan</dt><dd>{{ formatRupiah(UNIT_PRICE) }}</dd></div>
          <div><dt>{{ quantity }} × e-Meterai</dt><dd>{{ formatRupiah(subtotal) }}</dd></div>
          <div><dt>Biaya layanan</dt><dd>{{ formatRupiah(SERVICE_FEE) }}</dd></div>
          <div class="total"><dt>Total</dt><dd data-testid="total">{{ formatRupiah(total) }}</dd></div>
        </dl>
        <p class="hint">Nominal akhir ditetapkan oleh sistem pada saat pesanan dibuat.</p>
        <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>
        <button class="btn btn-primary btn-block" :disabled="loading" @click="submit">{{ loading ? 'Memproses…' : 'Lanjutkan ke Pembayaran' }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.qty { display: grid; grid-template-columns: 52px 1fr 52px; gap: 10px; }
.qty .input { text-align: center; font-size: 20px; font-weight: 700; }
.presets { display: flex; gap: 8px; }
.summary { margin: 0; display: flex; flex-direction: column; gap: 10px; }
.summary div { display: flex; justify-content: space-between; font-size: 14px; }
.summary dt { color: var(--text-2); }
.summary dd { margin: 0; font-weight: 600; }
.summary .total { border-top: 1px solid var(--border); padding-top: 12px; font-size: 16px; }
.summary .total dd { color: var(--green-800); font-size: 20px; font-weight: 800; }
</style>
