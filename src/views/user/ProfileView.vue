<script setup lang="ts">
import { useRouter } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { useAuthStore } from '@/stores/auth'
import { formatDate, maskPhone } from '@/utils/format'

const auth = useAuthStore()
const router = useRouter()

async function logout() {
  await auth.logout()
  router.replace('/masuk')
}
</script>

<template>
  <div class="narrow">
    <PageHeader title="Akun" />
    <div v-if="auth.me" class="card stack">
      <dl class="meta">
        <div><dt>Nomor telepon</dt><dd>{{ maskPhone(auth.me.phone_number) }}</dd></div>
        <div><dt>Status identitas</dt><dd><StatusBadge kind="user" :status="auth.me.status" /></dd></div>
        <div><dt>PIN transaksi</dt><dd>{{ auth.me.pin_set ? 'Aktif' : 'Belum dibuat' }}</dd></div>
        <div><dt>Terdaftar sejak</dt><dd>{{ formatDate(auth.me.created_at) }}</dd></div>
      </dl>
      <div class="row">
        <RouterLink v-if="auth.isAdmin" to="/admin" class="btn btn-secondary">Panel Admin</RouterLink>
        <button class="btn btn-danger" @click="logout">Keluar</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.narrow { max-width: 620px; }
.meta { margin: 0; display: flex; flex-direction: column; }
.meta div { display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--border); gap: 12px; }
.meta dt { color: var(--text-2); }
.meta dd { margin: 0; font-weight: 600; }
</style>
