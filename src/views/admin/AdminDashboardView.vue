<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api, messageOf } from '@/api/client'
import type { AdminStats } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import { formatNumber, formatRupiah } from '@/utils/format'

const stats = ref<AdminStats | null>(null)
const error = ref('')

onMounted(async () => {
  try {
    stats.value = await api.get<AdminStats>('/admin/stats')
  } catch (e) {
    error.value = messageOf(e)
  }
})
</script>

<template>
  <div>
    <PageHeader title="Dasbor" subtitle="Ringkasan operasional layanan MeteraiKu." />
    <div v-if="error" class="alert alert-error">{{ error }}</div>
    <div v-if="!stats && !error" class="center"><span class="spinner" /></div>
    <template v-if="stats">
      <RouterLink v-if="stats.pending_reviews > 0" to="/admin/verifikasi" class="alert alert-warning review-cta" data-testid="pending-cta">
        <span><b>{{ stats.pending_reviews }}</b> pengajuan verifikasi identitas menunggu tinjauan.</span>
        <span>Tinjau sekarang →</span>
      </RouterLink>
      <div class="kpis">
        <div class="kpi"><span>Pengguna terdaftar</span><b>{{ formatNumber(stats.users) }}</b><small>{{ formatNumber(stats.verified_users) }} terverifikasi · {{ formatNumber(stats.suspended_users) }} ditangguhkan</small></div>
        <div class="kpi"><span>Menunggu tinjauan</span><b data-testid="kpi-pending">{{ formatNumber(stats.pending_reviews) }}</b><small>pengajuan identitas</small></div>
        <div class="kpi"><span>Pendapatan</span><b>{{ formatRupiah(stats.revenue) }}</b><small>{{ formatNumber(stats.paid_orders) }} pesanan lunas</small></div>
        <div class="kpi"><span>e-Meterai terjual</span><b>{{ formatNumber(stats.credits_sold) }}</b><small>{{ formatNumber(stats.credits_outstanding) }} belum digunakan</small></div>
        <div class="kpi"><span>Pembubuhan berhasil</span><b>{{ formatNumber(stats.stamps_succeeded) }}</b><small>{{ formatNumber(stats.stamps_last_7_days) }} dalam 7 hari terakhir</small></div>
        <div class="kpi"><span>Pembubuhan gagal</span><b>{{ formatNumber(stats.stamps_failed) }}</b><small>saldo telah dikembalikan</small></div>
        <div class="kpi"><span>Dokumen diunggah</span><b>{{ formatNumber(stats.documents) }}</b><small>seluruh pengguna</small></div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.review-cta { display: flex; justify-content: space-between; gap: 12px; text-decoration: none; margin-bottom: 18px; flex-wrap: wrap; }
.kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
.kpi { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 18px; display: flex; flex-direction: column; gap: 4px; }
.kpi span { color: var(--text-2); font-size: 13px; }
.kpi b { font-size: 26px; color: var(--green-900); }
.kpi small { color: var(--text-2); font-size: 12px; }
</style>
