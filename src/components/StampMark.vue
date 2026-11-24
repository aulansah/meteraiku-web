<script setup lang="ts">
/**
 * Tanda "Bukti Pembubuhan" MeteraiKu — desain orisinal (bukan meterai resmi).
 * Proporsi 4:5 sama dengan tanda yang ditanam backend ke PDF.
 * Tanpa verifyUrl = pratinjau (pola QR tiruan), dipakai saat memposisikan.
 */
import { ref, watchEffect } from 'vue'
import QRCode from 'qrcode'

const props = withDefaults(defineProps<{ width?: number; verifyUrl?: string | null; code?: string | null }>(), {
  width: 200,
})
const qr = ref<string>('')

watchEffect(async () => {
  if (!props.verifyUrl) {
    qr.value = ''
    return
  }
  qr.value = await QRCode.toDataURL(props.verifyUrl, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: Math.max(256, Math.round(props.width * 2)),
    color: { dark: '#123529', light: '#ffffff' },
  })
})
</script>

<template>
  <div class="mark" :style="{ width: `${width}px`, height: `${width / 0.8}px`, '--w': `${width}px` }">
    <span class="brand">METERAIKU</span>
    <div class="qr">
      <img v-if="qr" :src="qr" :alt="`Kode QR verifikasi ${code ?? ''}`" />
      <svg v-else viewBox="0 0 21 21" aria-hidden="true">
        <path
          fill="#123529"
          d="M0 0h7v7H0zM2 2v3h3V2zM14 0h7v7h-7zm2 2v3h3V2zM0 14h7v7H0zm2 2v3h3v-3zM9 0h2v2H9zm0 4h3v2H9zM9 8h4v2H9zM0 9h2v3H0zm4 0h3v2H4zm10 0h3v2h-3zm5 0h2v4h-2zM9 12h2v3H9zm4 0h4v2h-4zm-4 5h3v4H9zm5-1h2v2h-2zm3 2h4v3h-4zm-3 2h2v1h-2z"
        />
      </svg>
    </div>
    <span v-if="code" class="code">{{ code }}</span>
    <span v-else class="hint-text">Pratinjau</span>
  </div>
</template>

<style scoped>
.mark {
  background: var(--green-900);
  border: calc(var(--w) * 0.02) solid var(--gold-500);
  border-radius: calc(var(--w) * 0.04);
  display: flex; flex-direction: column; align-items: center; justify-content: space-evenly;
  color: #fff; user-select: none;
}
.brand { color: var(--gold-500); font-weight: 800; letter-spacing: .12em; font-size: calc(var(--w) * 0.085); }
.qr { width: 80%; aspect-ratio: 1; background: #fff; border-radius: 4px; display: flex; align-items: center; justify-content: center; }
.qr img, .qr svg { width: 100%; height: 100%; display: block; }
.qr svg { width: 82%; height: 82%; }
.code { font-weight: 600; font-size: calc(var(--w) * 0.062); letter-spacing: .02em; }
.hint-text { font-size: calc(var(--w) * 0.06); color: var(--gold-50); opacity: .8; }
</style>
