import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { setSessionExpiredHandler } from './api/client'
import { useAuthStore } from './stores/auth'
import './styles/base.css'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(router)

// Refresh token ditolak di halaman mana pun → kembali ke halaman masuk.
setSessionExpiredHandler(() => {
  useAuthStore(pinia).reset()
  if (router.currentRoute.value.path !== '/masuk') {
    router.replace({ path: '/masuk', query: { sesi: 'berakhir' } })
  }
})

app.mount('#app')
