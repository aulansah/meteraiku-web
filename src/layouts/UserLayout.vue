<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandLogo from '@/components/BrandLogo.vue'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/api/client'
import type { NotificationItem } from '@/api/types'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const unread = ref(0)

const nav = [
  { to: '/', label: 'Beranda', icon: 'M3 11 12 3l9 8v10h-6v-7H9v7H3z' },
  { to: '/dokumen', label: 'Dokumen', icon: 'M6 3h8l5 5v13H6zM14 3v5h5' },
  { to: '/riwayat', label: 'Riwayat', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' },
  { to: '/akun', label: 'Akun', icon: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-5 16-5 16 0' },
]

async function loadUnread() {
  try {
    const res = await api.list<NotificationItem, { unread_count: number }>('/notifications')
    unread.value = res.meta.unread_count ?? 0
  } catch {
    unread.value = 0
  }
}

onMounted(loadUnread)
watch(() => route.fullPath, loadUnread)

async function logout() {
  await auth.logout()
  router.replace('/masuk')
}
</script>

<template>
  <div class="shell">
    <header class="topbar">
      <RouterLink to="/" class="home-link" aria-label="Beranda MeteraiKu"><BrandLogo /></RouterLink>
      <nav class="nav" aria-label="Navigasi utama">
        <RouterLink v-for="item in nav" :key="item.to" :to="item.to" class="nav-link" :class="{ active: item.to === '/' ? route.path === '/' : route.path.startsWith(item.to) }">
          {{ item.label }}
        </RouterLink>
      </nav>
      <div class="right">
        <RouterLink to="/notifikasi" class="bell" :aria-label="`Notifikasi, ${unread} belum dibaca`">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
          </svg>
          <span v-if="unread > 0" class="count">{{ unread > 9 ? '9+' : unread }}</span>
        </RouterLink>
        <RouterLink v-if="auth.isAdmin" to="/admin" class="btn btn-secondary btn-sm">Panel Admin</RouterLink>
        <button class="btn btn-ghost btn-sm logout" @click="logout">Keluar</button>
      </div>
    </header>
    <main class="main">
      <RouterView />
    </main>
    <nav class="bottom-nav" aria-label="Navigasi bawah">
      <RouterLink v-for="item in nav" :key="item.to" :to="item.to" class="bottom-link" :class="{ active: item.to === '/' ? route.path === '/' : route.path.startsWith(item.to) }">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path :d="item.icon" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span>{{ item.label }}</span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.shell { min-height: 100vh; display: flex; flex-direction: column; }
.topbar { position: sticky; top: 0; z-index: 10; height: 64px; background: #fff; border-bottom: 1px solid var(--border); display: flex; align-items: center; gap: 28px; padding: 0 24px; }
.home-link { text-decoration: none; }
.nav { display: flex; gap: 4px; }
.nav-link { padding: 8px 14px; border-radius: var(--radius-md); text-decoration: none; color: var(--text-2); font-weight: 600; font-size: 14px; }
.nav-link:hover { background: var(--bg); }
.nav-link.active { color: var(--green-800); background: var(--green-50); }
.right { margin-left: auto; display: flex; align-items: center; gap: 8px; }
.bell { position: relative; color: var(--text); display: inline-flex; padding: 8px; border-radius: 50%; }
.bell:hover { background: var(--bg); }
.count { position: absolute; top: 2px; right: 0; min-width: 18px; height: 18px; border-radius: 9px; background: var(--error); color: #fff; font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center; padding: 0 4px; }
.main { flex: 1; width: 100%; max-width: 1080px; margin: 0 auto; padding: 28px 20px 96px; }
.bottom-nav { display: none; }
@media (max-width: 760px) {
  .nav, .logout { display: none; }
  .topbar { padding: 0 16px; }
  .main { padding: 20px 16px 96px; }
  .bottom-nav { display: flex; position: fixed; bottom: 0; left: 0; right: 0; height: 68px; background: #fff; border-top: 1px solid var(--border); z-index: 10; }
  .bottom-link { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 11.5px; color: var(--text-2); text-decoration: none; }
  .bottom-link.active { color: var(--green-800); font-weight: 700; }
}
</style>
