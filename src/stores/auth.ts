import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api, ApiError, tokens } from '@/api/client'
import type { Profile, Tokens } from '@/api/types'

export const useAuthStore = defineStore('auth', () => {
  const me = ref<Profile | null>(null)
  const isLoggedIn = computed(() => !!tokens.access && !!me.value)
  const isAdmin = computed(() => me.value?.role === 'admin')

  async function login(phone: string, password: string) {
    const t = await api.post<Tokens>('/auth/login', { phone_number: phone, password })
    tokens.save(t)
    await loadMe()
  }

  async function loadMe(): Promise<Profile | null> {
    if (!tokens.access) {
      me.value = null
      return null
    }
    try {
      me.value = await api.get<Profile>('/me')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        tokens.clear()
        me.value = null
        return null
      }
      throw e
    }
    return me.value
  }

  async function logout() {
    const refresh = tokens.refresh
    try {
      if (refresh) await api.post('/auth/logout', { refresh_token: refresh })
    } catch {
      /* tetap keluar secara lokal walau server tidak terjangkau */
    }
    tokens.clear()
    me.value = null
  }

  function reset() {
    me.value = null
  }

  return { me, isLoggedIn, isAdmin, login, loadMe, logout, reset }
})

/** Langkah berikutnya sesuai status akun di server. */
export function nextStepFor(p: Profile): string {
  if (p.role === 'admin') return '/admin'
  switch (p.status) {
    case 'unverified':
      return `/verifikasi-otp?nomor=${encodeURIComponent(p.phone_number)}`
    case 'pending_verification':
    case 'rejected':
      return '/verifikasi-identitas'
    case 'verified':
      return p.pin_set ? '/' : '/buat-pin'
    default:
      return '/masuk'
  }
}
