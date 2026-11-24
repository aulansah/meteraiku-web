<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import * as pdfjs from 'pdfjs-dist'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { api, ApiError, messageOf, newIdempotencyKey } from '@/api/client'
import type { Balance, DocumentItem, StampResult } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import PinPad from '@/components/PinPad.vue'
import StampMark from '@/components/StampMark.vue'
import { overlapsSignature, SIGNATURE_ZONE, STAMP_ASPECT, STAMP_WIDTH } from '@/utils/stamp'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

const route = useRoute()
const router = useRouter()
const id = route.params.id as string

const doc = ref<DocumentItem | null>(null)
const balance = ref<Balance | null>(null)
const pdf = shallowRef<PDFDocumentProxy | null>(null)
const page = ref(1)
const canvas = ref<HTMLCanvasElement | null>(null)
const stage = ref<HTMLDivElement | null>(null)
const stageW = ref(0)
const stageH = ref(0)
const rendering = ref(false)
const error = ref('')
const step = ref<'position' | 'confirm' | 'pin'>('position')
const pin = ref('')
const submitting = ref(false)
let renderTask: RenderTask | null = null

// Posisi dinormalisasi 0..1 dengan titik asal kiri-atas (sama dengan API).
const pos = ref({ x: 0.08, y: 0.68 })
const heightRatio = ref(STAMP_WIDTH / STAMP_ASPECT) // diperbarui sesuai rasio halaman
const overlap = computed(() => overlapsSignature(pos.value.x, pos.value.y, STAMP_WIDTH, heightRatio.value))
const pageCount = computed(() => pdf.value?.numPages ?? doc.value?.page_count ?? 1)

// Kunci idempotensi dipertahankan selama hasilnya belum pasti (timeout/jaringan),
// sehingga mengirim ulang tidak memotong saldo dua kali.
let stampKey = newIdempotencyKey('stamp')
let positionId = ''

onMounted(async () => {
  try {
    const [d, b] = await Promise.all([api.get<DocumentItem>(`/documents/${id}`), api.get<Balance>('/wallet/balance')])
    doc.value = d
    balance.value = b
    if (d.status === 'completed') {
      router.replace(`/dokumen/${id}`)
      return
    }
    const blob = await api.blob(`/documents/${id}/file?variant=original`)
    pdf.value = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
    page.value = Math.min(d.page_count || 1, pdf.value.numPages)
    await render()
  } catch (e) {
    error.value = messageOf(e)
  }
  window.addEventListener('resize', render)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', render)
  renderTask?.cancel()
  pdf.value?.destroy()
})

async function render() {
  if (!pdf.value || !canvas.value || !stage.value) return
  rendering.value = true
  try {
    renderTask?.cancel()
    const p = await pdf.value.getPage(page.value)
    const base = p.getViewport({ scale: 1 })
    const maxW = Math.min(stage.value.parentElement?.clientWidth ?? 600, 640)
    const scale = maxW / base.width
    const vp = p.getViewport({ scale })
    const dpr = window.devicePixelRatio || 1
    canvas.value.width = Math.floor(vp.width * dpr)
    canvas.value.height = Math.floor(vp.height * dpr)
    canvas.value.style.width = `${vp.width}px`
    canvas.value.style.height = `${vp.height}px`
    stageW.value = vp.width
    stageH.value = vp.height
    heightRatio.value = (STAMP_WIDTH * base.width) / STAMP_ASPECT / base.height
    clamp()
    renderTask = p.render({ canvasContext: canvas.value.getContext('2d')!, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined })
    await renderTask.promise
  } catch (e) {
    if ((e as Error)?.name !== 'RenderingCancelledException') error.value = 'Dokumen tidak dapat ditampilkan.'
  } finally {
    rendering.value = false
  }
}

async function goPage(n: number) {
  page.value = Math.min(pageCount.value, Math.max(1, n))
  await nextTick()
  await render()
}

function clamp() {
  pos.value = {
    x: Math.min(1 - STAMP_WIDTH, Math.max(0, pos.value.x)),
    y: Math.min(1 - heightRatio.value, Math.max(0, pos.value.y)),
  }
}

// Geser dengan pointer (mouse, sentuh, pena).
let drag: { px: number; py: number; x: number; y: number } | null = null
function onDown(e: PointerEvent) {
  if (step.value !== 'position') return
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  drag = { px: e.clientX, py: e.clientY, x: pos.value.x, y: pos.value.y }
}
function onMove(e: PointerEvent) {
  if (!drag || !stageW.value) return
  pos.value = { x: drag.x + (e.clientX - drag.px) / stageW.value, y: drag.y + (e.clientY - drag.py) / stageH.value }
  clamp()
}
function onUp() {
  drag = null
}
function onKey(e: KeyboardEvent) {
  if (step.value !== 'position') return
  const d = e.shiftKey ? 0.05 : 0.01
  const map: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }
  const m = map[e.key]
  if (!m) return
  e.preventDefault()
  pos.value = { x: pos.value.x + m[0], y: pos.value.y + m[1] }
  clamp()
}

async function savePosition() {
  error.value = ''
  if (overlap.value) {
    error.value = 'Posisi stempel menutupi area tanda tangan. Geser stempel ke lokasi lain.'
    return
  }
  submitting.value = true
  try {
    const res = await api.post<{ stamp_position_id: string }>(`/documents/${id}/stamp-position`, {
      page_number: page.value,
      x: +pos.value.x.toFixed(4),
      y: +pos.value.y.toFixed(4),
      width: STAMP_WIDTH,
      height: +heightRatio.value.toFixed(4),
    })
    positionId = res.stamp_position_id
    stampKey = newIdempotencyKey('stamp')
    step.value = 'confirm'
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    submitting.value = false
  }
}

async function submitStamp(value: string) {
  error.value = ''
  submitting.value = true
  try {
    const res = await api.post<StampResult>(`/documents/${id}/stamp`, { stamp_position_id: positionId, pin: value }, { 'Idempotency-Key': stampKey })
    if (res.status === 'failed') throw new ApiError('STAMP_FAILED', res.failure_reason ?? 'Pembubuhan gagal. Saldo Anda tidak terpotong.')
    router.replace(`/dokumen/${id}?baru=1`)
  } catch (e) {
    pin.value = ''
    if (e instanceof ApiError) {
      if (e.code === 'TIMEOUT' || e.code === 'NETWORK') {
        error.value = `${e.message} Permintaan yang sama akan dikirim ulang tanpa memotong saldo dua kali.`
        return
      }
      stampKey = newIdempotencyKey('stamp')
      if (e.code === 'DOCUMENT_ALREADY_STAMPED') {
        router.replace(`/dokumen/${id}`)
        return
      }
      if (e.code === 'INSUFFICIENT_BALANCE') {
        error.value = 'Saldo e-Meterai Anda tidak mencukupi. Silakan lakukan pembelian terlebih dahulu.'
        return
      }
      if (e.code === 'PIN_LOCKED') {
        error.value = 'PIN terkunci sementara karena terlalu banyak percobaan. Silakan coba lagi nanti.'
        return
      }
    }
    error.value = messageOf(e)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader title="Bubuhkan Stempel" :subtitle="doc ? doc.file_name : ''">
      <RouterLink :to="`/dokumen/${id}`" class="btn btn-ghost">Batal</RouterLink>
    </PageHeader>

    <div class="layout">
      <div class="viewer card-flat">
        <div class="pager-bar">
          <button class="btn btn-secondary btn-sm" :disabled="page <= 1 || step !== 'position'" @click="goPage(page - 1)">Sebelumnya</button>
          <span class="small">Halaman {{ page }} dari {{ pageCount }}</span>
          <button class="btn btn-secondary btn-sm" :disabled="page >= pageCount || step !== 'position'" @click="goPage(page + 1)">Berikutnya</button>
        </div>
        <div class="stage-wrap">
          <div ref="stage" class="stage" :style="{ width: stageW ? `${stageW}px` : '100%', height: stageH ? `${stageH}px` : '420px' }">
            <canvas ref="canvas" />
            <div v-if="!pdf && !error" class="center loading"><span class="spinner" /></div>
            <template v-if="stageW">
              <div
                class="sig-zone"
                :style="{ left: `${SIGNATURE_ZONE.x * 100}%`, top: `${SIGNATURE_ZONE.y * 100}%` }"
                aria-hidden="true"
              >
                <span>Area tanda tangan</span>
              </div>
              <div
                class="stamp"
                :class="{ bad: overlap, locked: step !== 'position' }"
                :style="{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%`, width: `${STAMP_WIDTH * stageW}px` }"
                role="slider"
                tabindex="0"
                aria-label="Posisi stempel. Gunakan tombol panah untuk menggeser."
                :aria-valuetext="`x ${Math.round(pos.x * 100)} persen, y ${Math.round(pos.y * 100)} persen`"
                data-testid="stamp-handle"
                @pointerdown="onDown"
                @pointermove="onMove"
                @pointerup="onUp"
                @pointercancel="onUp"
                @keydown="onKey"
              >
                <StampMark :width="STAMP_WIDTH * stageW" />
              </div>
            </template>
          </div>
        </div>
      </div>

      <aside class="card stack side">
        <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>

        <template v-if="step === 'position'">
          <h2>1. Tentukan posisi</h2>
          <p class="muted small">Geser stempel ke lokasi yang diinginkan. Stempel tidak boleh menutupi area tanda tangan di kanan bawah halaman.</p>
          <div v-if="overlap" class="alert alert-warning">Stempel menutupi area tanda tangan.</div>
          <button class="btn btn-primary btn-block" :disabled="!pdf || overlap || submitting" data-testid="save-position" @click="savePosition">
            {{ submitting ? 'Menyimpan…' : 'Gunakan Posisi Ini' }}
          </button>
        </template>

        <template v-else-if="step === 'confirm'">
          <h2>2. Konfirmasi</h2>
          <dl class="meta">
            <div><dt>Dokumen</dt><dd>{{ doc?.file_name }}</dd></div>
            <div><dt>Halaman</dt><dd>{{ page }}</dd></div>
            <div><dt>Biaya</dt><dd>1 e-Meterai</dd></div>
            <div><dt>Saldo saat ini</dt><dd>{{ balance?.balance ?? '—' }} e-Meterai</dd></div>
          </dl>
          <div v-if="balance && balance.balance < 1" class="alert alert-warning">
            Saldo tidak mencukupi. <RouterLink to="/beli">Beli e-Meterai</RouterLink>
          </div>
          <p class="hint">Dokumen yang telah dibubuhi tidak dapat diubah atau dibubuhi ulang.</p>
          <div class="row">
            <button class="btn btn-secondary" @click="step = 'position'">Ubah Posisi</button>
            <button class="btn btn-primary" :disabled="!balance || balance.balance < 1" data-testid="confirm-stamp" @click="step = 'pin'">Lanjutkan</button>
          </div>
        </template>

        <template v-else>
          <h2>3. Masukkan PIN</h2>
          <p class="muted small">Masukkan PIN transaksi 6 digit untuk membubuhkan stempel.</p>
          <PinPad v-model="pin" :disabled="submitting" @complete="submitStamp" />
          <div v-if="submitting" class="row" style="justify-content: center"><span class="spinner" /><span class="small">Memproses pembubuhan…</span></div>
          <button class="btn btn-ghost" :disabled="submitting" @click="step = 'confirm'">Kembali</button>
        </template>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.layout { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 20px; align-items: start; }
@media (max-width: 900px) { .layout { grid-template-columns: 1fr; } }
.viewer { padding: 12px; }
.pager-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; }
.stage-wrap { display: flex; justify-content: center; overflow: hidden; }
.stage { position: relative; background: #fff; box-shadow: var(--shadow-1); touch-action: none; }
.stage canvas { display: block; }
.loading { position: absolute; inset: 0; }
.sig-zone { position: absolute; right: 0; bottom: 0; border: 2px dashed var(--error); background: rgba(193, 39, 45, .06); display: flex; align-items: flex-start; justify-content: flex-end; padding: 4px 6px; pointer-events: none; }
.sig-zone span { font-size: 11px; color: var(--error); font-weight: 600; }
.stamp { position: absolute; cursor: grab; outline-offset: 3px; border-radius: 6px; }
.stamp:active { cursor: grabbing; }
.stamp:focus-visible { outline: 3px solid var(--gold-500); }
.stamp.bad { outline: 3px solid var(--error); }
.stamp.locked { cursor: default; }
.side { position: sticky; top: 84px; }
.meta { margin: 0; display: flex; flex-direction: column; gap: 8px; }
.meta div { display: flex; justify-content: space-between; gap: 10px; font-size: 14px; }
.meta dt { color: var(--text-2); }
.meta dd { margin: 0; font-weight: 600; text-align: right; }
</style>
