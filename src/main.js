import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { translate } from './localization'
import './assets/main.css'

const app   = createApp(App)
const pinia = createPinia()

app.config.globalProperties.$t = translate
app.use(pinia).use(router)

// Restore session + load stores after router is ready
router.isReady().then(async () => {
  const { useAuthStore }     = await import('./stores/auth')
  const { useCartStore }     = await import('./stores/cart')
  const { useWishlistStore } = await import('./stores/wishlist')

  const auth = useAuthStore()

  // If token exists, verify with server
  if (localStorage.getItem('fashion-token')) {
    await auth.refresh().catch(() => {})
  }

  // Load cart & wishlist
  useCartStore().load()
  useWishlistStore().load()
})

app.mount('#app')
