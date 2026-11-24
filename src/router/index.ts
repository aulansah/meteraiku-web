import { createRouter, createWebHistory, type RouteLocationNormalized } from 'vue-router'
import { tokens } from '@/api/client'
import { nextStepFor, useAuthStore } from '@/stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    /** Halaman publik (masuk, daftar, lupa kata sandi). */
    guest?: boolean
    /** Langkah persiapan akun yang hanya boleh dibuka pada status tertentu. */
    step?: 'otp' | 'identity' | 'pin'
    admin?: boolean
    title?: string
  }
}

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    {
      // Grup tata letak autentikasi. Anak memakai path absolut; induk sengaja
      // tidak memakai '/' agar tidak menyaingi rute beranda pengguna.
      path: '/_auth',
      redirect: '/masuk',
      component: () => import('@/layouts/AuthLayout.vue'),
      children: [
        { path: '/masuk', component: () => import('@/views/auth/LoginView.vue'), meta: { guest: true, title: 'Masuk' } },
        { path: '/daftar', component: () => import('@/views/auth/RegisterView.vue'), meta: { guest: true, title: 'Daftar' } },
        { path: '/lupa-kata-sandi', component: () => import('@/views/auth/ForgotPasswordView.vue'), meta: { guest: true, title: 'Lupa Kata Sandi' } },
        { path: '/verifikasi-otp', component: () => import('@/views/auth/OtpView.vue'), meta: { step: 'otp', title: 'Verifikasi Nomor' } },
        { path: '/verifikasi-identitas', component: () => import('@/views/onboarding/IdentityView.vue'), meta: { step: 'identity', title: 'Verifikasi Identitas' } },
        { path: '/buat-pin', component: () => import('@/views/onboarding/PinSetupView.vue'), meta: { step: 'pin', title: 'Buat PIN' } },
      ],
    },
    {
      path: '/',
      component: () => import('@/layouts/UserLayout.vue'),
      children: [
        { path: '', component: () => import('@/views/user/HomeView.vue'), meta: { title: 'Beranda' } },
        { path: 'beli', component: () => import('@/views/user/PurchaseView.vue'), meta: { title: 'Beli e-Meterai' } },
        { path: 'pembayaran/:id', component: () => import('@/views/user/PaymentView.vue'), meta: { title: 'Pembayaran' } },
        { path: 'dokumen', component: () => import('@/views/user/DocumentsView.vue'), meta: { title: 'Dokumen' } },
        { path: 'dokumen/:id', component: () => import('@/views/user/DocumentDetailView.vue'), meta: { title: 'Detail Dokumen' } },
        { path: 'dokumen/:id/bubuhkan', component: () => import('@/views/user/StampView.vue'), meta: { title: 'Bubuhkan Stempel' } },
        { path: 'riwayat', component: () => import('@/views/user/HistoryView.vue'), meta: { title: 'Riwayat Saldo' } },
        { path: 'notifikasi', component: () => import('@/views/user/NotificationsView.vue'), meta: { title: 'Notifikasi' } },
        { path: 'akun', component: () => import('@/views/user/ProfileView.vue'), meta: { title: 'Akun' } },
      ],
    },
    {
      path: '/admin',
      component: () => import('@/layouts/AdminLayout.vue'),
      meta: { admin: true },
      children: [
        { path: '', component: () => import('@/views/admin/AdminDashboardView.vue'), meta: { admin: true, title: 'Dasbor Admin' } },
        { path: 'verifikasi', component: () => import('@/views/admin/AdminVerificationsView.vue'), meta: { admin: true, title: 'Verifikasi Identitas' } },
        { path: 'pengguna', component: () => import('@/views/admin/AdminUsersView.vue'), meta: { admin: true, title: 'Pengguna' } },
        { path: 'pesanan', component: () => import('@/views/admin/AdminOrdersView.vue'), meta: { admin: true, title: 'Pesanan' } },
        { path: 'pembubuhan', component: () => import('@/views/admin/AdminStampsView.vue'), meta: { admin: true, title: 'Pembubuhan' } },
      ],
    },
    { path: '/:pathMatch(.*)*', component: () => import('@/views/NotFoundView.vue'), meta: { title: 'Halaman Tidak Ditemukan' } },
  ],
})

const stepOf: Record<string, 'otp' | 'identity' | 'pin' | undefined> = {
  unverified: 'otp',
  pending_verification: 'identity',
  rejected: 'identity',
}

router.beforeEach(async (to: RouteLocationNormalized) => {
  const auth = useAuthStore()
  const isNotFound = to.matched.some((r) => r.path === '/:pathMatch(.*)*')
  if (isNotFound) return true

  if (!tokens.access) {
    auth.reset()
    if (to.meta.guest) return true
    return { path: '/masuk', query: to.fullPath !== '/' ? { lanjut: to.fullPath } : {} }
  }

  const me = auth.me ?? (await auth.loadMe().catch(() => null))
  if (!me) return to.meta.guest ? true : { path: '/masuk' }

  const next = nextStepFor(me)
  if (to.meta.guest) return next

  if (me.role === 'admin') {
    // Admin memakai panel admin; halaman pengguna lain tetap boleh dibuka bila sudah siap.
    if (to.meta.admin) return true
    if (to.meta.step) return '/admin'
    return me.pin_set ? true : '/admin'
  }
  if (to.meta.admin) return next

  const required = me.status === 'verified' && !me.pin_set ? 'pin' : stepOf[me.status]
  if (required) return to.meta.step === required ? true : next
  if (to.meta.step) return '/'
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · MeteraiKu` : 'MeteraiKu'
})

export default router
