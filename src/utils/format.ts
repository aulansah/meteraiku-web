const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })
const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const number = new Intl.NumberFormat('id-ID')

export const formatRupiah = (n: number) => rupiah.format(n)
export const formatNumber = (n: number) => number.format(n)
export const formatDate = (iso: string | null | undefined) => (iso ? dateTime.format(new Date(iso)) : '—')

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function maskPhone(p: string): string {
  return p.length < 7 ? p : `${p.slice(0, 4)}••••${p.slice(-3)}`
}

type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral'
export interface Label {
  text: string
  tone: Tone
}

const labels: Record<string, Record<string, Label>> = {
  document: {
    uploaded: { text: 'Belum dibubuhi', tone: 'neutral' },
    validated: { text: 'Belum dibubuhi', tone: 'neutral' },
    ready_for_stamping: { text: 'Siap dibubuhi', tone: 'neutral' },
    stamping_in_progress: { text: 'Sedang diproses', tone: 'info' },
    completed: { text: 'Selesai', tone: 'success' },
    failed: { text: 'Gagal', tone: 'error' },
    rejected: { text: 'Ditolak', tone: 'error' },
  },
  order: {
    created: { text: 'Menunggu metode pembayaran', tone: 'neutral' },
    pending: { text: 'Menunggu pembayaran', tone: 'warning' },
    success: { text: 'Lunas', tone: 'success' },
    failed: { text: 'Gagal', tone: 'error' },
    expired: { text: 'Kedaluwarsa', tone: 'neutral' },
  },
  stamp: {
    submitted: { text: 'Diajukan', tone: 'info' },
    processing: { text: 'Sedang diproses', tone: 'info' },
    success: { text: 'Berhasil', tone: 'success' },
    failed: { text: 'Gagal', tone: 'error' },
  },
  user: {
    unverified: { text: 'Nomor belum diverifikasi', tone: 'neutral' },
    pending_verification: { text: 'Menunggu verifikasi identitas', tone: 'warning' },
    verified: { text: 'Terverifikasi', tone: 'success' },
    rejected: { text: 'Ditolak', tone: 'error' },
    suspended: { text: 'Ditangguhkan', tone: 'error' },
  },
  verification: {
    submitted: { text: 'Menunggu tinjauan', tone: 'warning' },
    in_review: { text: 'Menunggu tinjauan', tone: 'warning' },
    approved: { text: 'Disetujui', tone: 'success' },
    rejected: { text: 'Ditolak', tone: 'error' },
  },
}

export function statusLabel(kind: keyof typeof labels, status: string): Label {
  return labels[kind]?.[status] ?? { text: status, tone: 'neutral' }
}

export const paymentMethodLabel: Record<string, string> = {
  virtual_account: 'Virtual Account',
  qris: 'QRIS',
  ewallet: 'Dompet Digital',
}
