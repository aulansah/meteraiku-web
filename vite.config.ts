import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

// Saat pengembangan, permintaan ke API diteruskan ke backend Go agar
// tidak terkena CORS dan tautan /v/{kode} (halaman verifikasi) tetap jalan.
const backend = process.env.API_PROXY_TARGET ?? 'http://localhost:8080'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5173,
    proxy: {
      '/api': backend,
      '/v/': backend,
      '/docs': backend,
      '/openapi.yaml': backend,
    },
  },
  preview: {
    port: 4173,
    proxy: { '/api': backend, '/v/': backend, '/docs': backend, '/openapi.yaml': backend },
  },
  build: { chunkSizeWarningLimit: 1500 },
})
