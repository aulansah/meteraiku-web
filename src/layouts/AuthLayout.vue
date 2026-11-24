<script setup lang="ts">
import BrandLogo from '@/components/BrandLogo.vue'
</script>

<template>
  <div class="auth">
    <aside class="panel" aria-hidden="true">
      <BrandLogo light />
      <div>
        <h2>Bubuhkan dokumen digital dengan bukti yang dapat diverifikasi.</h2>
        <p>Setiap dokumen yang dibubuhi melalui MeteraiKu memuat kode QR yang dapat dipindai siapa pun untuk memeriksa catatan pembubuhannya.</p>
      </div>
      <p class="small">© MeteraiKu</p>
    </aside>
    <main class="content">
      <div class="inner">
        <div class="mobile-brand"><BrandLogo /></div>
        <RouterView />
      </div>
    </main>
  </div>
</template>

<style scoped>
.auth { min-height: 100vh; display: grid; grid-template-columns: minmax(320px, 440px) 1fr; }
.panel { background: var(--green-900); color: #e7eeec; padding: 40px; display: flex; flex-direction: column; justify-content: space-between; gap: 24px; }
.panel h2 { color: #fff; font-size: 26px; margin-bottom: 12px; }
.panel p { line-height: 1.6; }
.content { display: flex; align-items: center; justify-content: center; padding: 32px 20px; }
.inner { width: 100%; max-width: 420px; }
.mobile-brand { display: none; margin-bottom: 24px; }
@media (max-width: 820px) {
  .auth { grid-template-columns: 1fr; }
  .panel { display: none; }
  .mobile-brand { display: block; }
}
</style>
