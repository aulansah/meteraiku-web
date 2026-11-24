/**
 * Klien HTTP tunggal untuk seluruh aplikasi.
 *
 * - Membuka amplop respons `{ data }` dan mengubah `{ error }` menjadi ApiError.
 * - Access token berumur 15 menit; saat API membalas 401 UNAUTHORIZED, klien
 *   menukar refresh token SEKALI lalu mengulang permintaan. Refresh token di
 *   server bersifat sekali pakai, sehingga permintaan yang gagal bersamaan
 *   berbagi satu proses refresh (single-flight).
 * - Bila refresh ditolak, token dihapus dan onSessionExpired dipanggil.
 */
import type { ListMeta, Tokens } from './types'

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')

const ACCESS_KEY = 'mk_access_token'
const REFRESH_KEY = 'mk_refresh_token'
const TIMEOUT_MS = 30_000
const UPLOAD_TIMEOUT_MS = 120_000

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 0,
    public readonly retryable = false,
  ) {
    super(message)
  }
}

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function storageSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* penyimpanan tidak tersedia (mode privat) — sesi hanya bertahan di memori */
  }
}

let memoryAccess = storageGet(ACCESS_KEY)
let memoryRefresh = storageGet(REFRESH_KEY)

export const tokens = {
  get access() {
    return memoryAccess
  },
  get refresh() {
    return memoryRefresh
  },
  save(t: Pick<Tokens, 'access_token' | 'refresh_token'>) {
    memoryAccess = t.access_token
    memoryRefresh = t.refresh_token
    storageSet(ACCESS_KEY, t.access_token)
    storageSet(REFRESH_KEY, t.refresh_token)
  },
  clear() {
    memoryAccess = null
    memoryRefresh = null
    storageSet(ACCESS_KEY, null)
    storageSet(REFRESH_KEY, null)
  },
}

/** Dipasang di main.ts: arahkan pengguna ke halaman masuk. */
export let onSessionExpired: () => void = () => {}
export function setSessionExpiredHandler(fn: () => void) {
  onSessionExpired = fn
}

interface RequestOptions {
  body?: unknown
  form?: FormData
  headers?: Record<string, string>
  timeout?: number
}

async function rawFetch(method: string, path: string, opts: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers }
  if (tokens.access) headers.Authorization = `Bearer ${tokens.access}`
  let body: BodyInit | undefined
  if (opts.form) body = opts.form
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), opts.timeout ?? TIMEOUT_MS)
  try {
    return await fetch(API_BASE + path, { method, headers, body, signal: controller.signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') {
      throw new ApiError('TIMEOUT', 'Server tidak merespons. Silakan coba lagi.', 0, true)
    }
    throw new ApiError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi Anda.', 0, true)
  } finally {
    clearTimeout(timer)
  }
}

async function parseJSON(res: Response): Promise<any> {
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

async function toError(res: Response): Promise<ApiError> {
  const json = await parseJSON(res)
  const err = json?.error
  if (err?.code) return new ApiError(err.code, err.message ?? 'Terjadi kesalahan', res.status, !!err.retryable)
  return new ApiError(`HTTP_${res.status}`, `Terjadi kesalahan pada server (${res.status}).`, res.status, res.status >= 500)
}

let refreshing: Promise<boolean> | null = null

function refreshOnce(): Promise<boolean> {
  refreshing ??= doRefresh().finally(() => {
    refreshing = null
  })
  return refreshing
}

async function doRefresh(): Promise<boolean> {
  const refreshToken = tokens.refresh
  if (!refreshToken) return expire()
  let res: Response
  try {
    res = await fetch(API_BASE + '/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
  } catch {
    return false // gangguan jaringan: jangan buang sesi
  }
  if (res.ok) {
    const json = await parseJSON(res)
    if (json?.data?.access_token) {
      tokens.save(json.data)
      return true
    }
  }
  return expire()
}

function expire(): false {
  tokens.clear()
  onSessionExpired()
  return false
}

async function send(method: string, path: string, opts: RequestOptions = {}): Promise<Response> {
  let res = await rawFetch(method, path, opts)
  if (res.status === 401 && tokens.refresh) {
    const err = await toError(res.clone())
    if (err.code === 'UNAUTHORIZED' && (await refreshOnce())) {
      res = await rawFetch(method, path, opts)
    }
  }
  return res
}

async function data<T>(res: Response): Promise<T> {
  if (!res.ok) throw await toError(res)
  const json = await parseJSON(res)
  return (json?.data ?? null) as T
}

export const api = {
  async get<T>(path: string): Promise<T> {
    return data<T>(await send('GET', path))
  },
  async post<T>(path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
    return data<T>(await send('POST', path, { body: body ?? {}, headers }))
  },
  async patch<T>(path: string, body?: unknown): Promise<T> {
    return data<T>(await send('PATCH', path, { body: body ?? {} }))
  },
  async upload<T>(path: string, form: FormData): Promise<T> {
    return data<T>(await send('POST', path, { form, timeout: UPLOAD_TIMEOUT_MS }))
  },
  /** Daftar beserta `meta` (paginasi admin, jumlah notifikasi belum dibaca). */
  async list<T, M = ListMeta>(path: string): Promise<{ data: T[]; meta: M }> {
    const res = await send('GET', path)
    if (!res.ok) throw await toError(res)
    const json = await parseJSON(res)
    return { data: json?.data ?? [], meta: (json?.meta ?? { total: 0, limit: 20, offset: 0 }) as M }
  },
  /** Berkas biner (PDF, foto) sebagai Blob. */
  async blob(path: string): Promise<Blob> {
    const res = await send('GET', path, { timeout: UPLOAD_TIMEOUT_MS })
    if (!res.ok) throw await toError(res)
    return res.blob()
  },
}

/** Pesan yang layak ditampilkan untuk error apa pun. */
export function messageOf(e: unknown): string {
  if (e instanceof ApiError) return e.message
  return 'Terjadi kesalahan yang tidak terduga. Silakan coba lagi.'
}

/** Kunci idempotensi: satu per niat pengguna (BRULE-STAMP-02). */
export function newIdempotencyKey(prefix: string): string {
  const rand = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return `${prefix}-${rand}`
}
