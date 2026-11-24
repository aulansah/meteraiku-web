<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import BrandLogo from '@/components/BrandLogo.vue'
import { useAuthStore } from '@/stores/auth'
import { maskPhone } from '@/utils/format'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const nav = [
  { to: '/admin', label: 'Dasbor', exact: true },
  { to: '/admin/verifikasi', label: 'Verifikasi Identitas' },
  { to: '/admin/pengguna', label: 'Pengguna' },
  { to: '/admin/pesanan', label: 'Pesanan' },
  { to: '/admin/pembubuhan', label: 'Pembubuhan' },
]
const isActive = (item: { to: string; exact?: boolean }) => (item.exact ? route.path === item.to : route.path.startsWith(item.to))

async function logout() {
  await auth.logout()
  router.replace('/masuk')
}
</script>

<template>
  <div class="admin">
    <aside class="sidebar">
      <div class="brand-wrap">
        <BrandLogo light />
        <span class="tag">Administrator</span>
      </div>
      <nav aria-label="Navigasi admin">
        <RouterLink v-for="item in nav" :key="item.to" :to="item.to" class="link" :class="{ active: isActive(item) }">{{ item.label }}</RouterLink>
      </nav>
      <div class="foot">
        <p class="small">{{ auth.me ? maskPhone(auth.me.phone_number) : '' }}</p>
        <a href="/docs" target="_blank" rel="noopener" class="small doc-link">Dokumentasi API</a>
        <button class="btn btn-secondary btn-sm out" @click="logout">Keluar</button>
      </div>
    </aside>
    <main class="main"><RouterView /></main>
  </div>
</template>

<style scoped>
.admin { min-height: 100vh; display: grid; grid-template-columns: 248px 1fr; }
.sidebar { background: var(--green-900); color: #cfdcd7; padding: 22px 16px; display: flex; flex-direction: column; gap: 24px; position: sticky; top: 0; height: 100vh; }
.brand-wrap { display: flex; flex-direction: column; gap: 6px; padding: 0 8px; }
.tag { font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--gold-500); font-weight: 700; }
nav { display: flex; flex-direction: column; gap: 4px; }
.link { padding: 10px 12px; border-radius: var(--radius-md); color: #cfdcd7; text-decoration: none; font-weight: 600; font-size: 14px; }
.link:hover { background: rgba(255, 255, 255, .06); }
.link.active { background: rgba(201, 162, 75, .16); color: #fff; box-shadow: inset 3px 0 0 var(--gold-500); }
.foot { margin-top: auto; display: flex; flex-direction: column; gap: 8px; padding: 0 8px; }
.doc-link { color: var(--gold-500); }
.out { color: #fff; border-color: rgba(255, 255, 255, .4); }
.out:hover { background: rgba(255, 255, 255, .08) !important; }
.main { padding: 28px 28px 60px; min-width: 0; }
@media (max-width: 900px) {
  .admin { grid-template-columns: 1fr; }
  .sidebar { position: static; height: auto; }
  nav { flex-direction: row; flex-wrap: wrap; }
  .main { padding: 20px 16px 48px; }
}
</style>
