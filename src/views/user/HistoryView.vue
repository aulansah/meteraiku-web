<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api, messageOf } from '@/api/client'
import type { Balance, WalletTx } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import EmptyState from '@/components/EmptyState.vue'
import { formatDate } from '@/utils/format'

const items = ref<WalletTx[]>([])
const balance = ref<Balance | null>(null)
const loading = ref(true)
const error = ref('')
const labels: Record<string, string> = {
  purchase: 'Pembelian e-Meterai',
  reserve: 'Pembubuhan dokumen',
  release: 'Pengembalian saldo (pembubuhan gagal)',
}

onMounted(async () => {
  try {
    ;[items.value, balance.value] = await Promise.all([api.get<WalletTx[]>('/wallet/history'), api.get<Balance>('/wallet/balance')])
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div>
    <PageHeader title="Riwayat Saldo" :subtitle="balance ? `Saldo saat ini: ${balance.balance} e-Meterai` : ''">
      <RouterLink to="/beli" class="btn btn-primary">Beli e-Meterai</RouterLink>
    </PageHeader>
    <div v-if="error" class="alert alert-error">{{ error }}</div>
    <div class="card-flat">
      <div v-if="loading" class="center"><span class="spinner" /></div>
      <EmptyState v-else-if="items.length === 0" title="Belum ada transaksi" description="Riwayat pembelian dan pemakaian e-Meterai akan tampil di sini." />
      <ul v-else class="list">
        <li v-for="t in items" :key="t.id" class="item">
          <div>
            <b>{{ labels[t.type] ?? t.type }}</b>
            <p class="muted small">{{ formatDate(t.created_at) }}</p>
          </div>
          <span class="amount" :class="t.amount > 0 ? 'plus' : 'minus'">{{ t.amount > 0 ? '+' : '' }}{{ t.amount }} e-Meterai</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.list { list-style: none; margin: 0; padding: 0; }
.item { display: flex; justify-content: space-between; align-items: center; padding: 14px 20px; border-bottom: 1px solid var(--border); }
.item:last-child { border-bottom: 0; }
.amount { font-weight: 700; white-space: nowrap; }
.plus { color: var(--success); }
.minus { color: var(--text); }
</style>
