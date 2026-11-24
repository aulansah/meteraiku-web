<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api, messageOf } from '@/api/client'
import type { Balance, DocumentItem } from '@/api/types'
import StatusBadge from '@/components/StatusBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import { formatDate } from '@/utils/format'

const balance = ref<Balance | null>(null)
const docs = ref<DocumentItem[]>([])
const error = ref('')
const loading = ref(true)

const hour = new Date().getHours()
const greeting = hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam'

onMounted(async () => {
  try {
    const [b, d] = await Promise.all([api.get<Balance>('/wallet/balance'), api.get<DocumentItem[]>('/documents')])
    balance.value = b
    docs.value = d.slice(0, 5)
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="stack">
    <div>
      <h1>{{ greeting }}</h1>
      <p class="muted">Kelola saldo e-Meterai dan dokumen Anda.</p>
    </div>
    <div v-if="error" class="alert alert-error">{{ error }}</div>

    <section class="balance" aria-label="Saldo e-Meterai">
      <div>
        <p class="label">SALDO E-METERAI</p>
        <p class="amount" data-testid="balance">
          <template v-if="balance">{{ balance.balance }} <span>e-Meterai</span></template>
          <template v-else>—</template>
        </p>
        <p class="sub">{{ balance && balance.reserved_balance > 0 ? `${balance.reserved_balance} sedang diproses` : 'Siap digunakan untuk membubuhkan dokumen' }}</p>
      </div>
      <div class="actions">
        <RouterLink to="/dokumen?unggah=1" class="btn btn-gold">Bubuhkan Dokumen</RouterLink>
        <RouterLink to="/beli" class="btn btn-outline-light">Beli e-Meterai</RouterLink>
      </div>
    </section>

    <section class="card-flat">
      <div class="row-between head">
        <h2>Dokumen Terbaru</h2>
        <RouterLink to="/dokumen" class="small">Lihat semua</RouterLink>
      </div>
      <div v-if="loading" class="center"><span class="spinner" /></div>
      <EmptyState v-else-if="docs.length === 0" title="Belum ada dokumen" description="Unggah dokumen PDF untuk mulai membubuhkan stempel.">
        <RouterLink to="/dokumen?unggah=1" class="btn btn-primary btn-sm">Unggah Dokumen</RouterLink>
      </EmptyState>
      <ul v-else class="list">
        <li v-for="d in docs" :key="d.id">
          <RouterLink :to="`/dokumen/${d.id}`" class="item">
            <div class="stack-sm" style="gap: 2px; min-width: 0">
              <b class="name">{{ d.file_name }}</b>
              <span class="muted small">{{ d.page_count }} halaman · {{ formatDate(d.created_at) }}</span>
            </div>
            <StatusBadge kind="document" :status="d.status" />
          </RouterLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.balance { background: linear-gradient(135deg, var(--green-900), var(--green-800)); color: #fff; border-radius: var(--radius-lg); padding: 26px; display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; flex-wrap: wrap; box-shadow: var(--shadow-2); }
.label { font-size: 12px; letter-spacing: .12em; color: var(--gold-500); font-weight: 700; }
.amount { font-size: 34px; font-weight: 800; margin-top: 6px; }
.amount span { font-size: 16px; font-weight: 600; opacity: .85; }
.sub { font-size: 13px; opacity: .8; }
.actions { display: flex; gap: 10px; flex-wrap: wrap; }
.btn-gold { background: var(--gold-500); color: var(--green-900); }
.btn-gold:hover { background: #d9b462; }
.btn-outline-light { border-color: rgba(255, 255, 255, .6); color: #fff; background: transparent; }
.btn-outline-light:hover { background: rgba(255, 255, 255, .08); }
.head { padding: 16px 20px; border-bottom: 1px solid var(--border); }
.list { list-style: none; margin: 0; padding: 0; }
.item { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 20px; border-bottom: 1px solid var(--border); color: inherit; text-decoration: none; }
.list li:last-child .item { border-bottom: 0; }
.item:hover { background: var(--bg); }
.name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
