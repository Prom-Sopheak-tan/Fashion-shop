import { defineStore } from 'pinia'
import api from '../services/api'
import { useAuthStore } from './auth'

const LOCAL_KEY = 'maison-wishlist'

export const useWishlistStore = defineStore('wishlist', {
  state: () => ({ items: [], ids: JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]') }),
  getters: {
    count: (state) => state.ids.length,
    has:   (state) => (id) => state.ids.includes(id),
  },
  actions: {
    async load() {
      const auth = useAuthStore()
      if (auth.isLoggedIn) {
        try {
          const { data } = await api.get('/wishlist')
          this.items = data.items
          this.ids   = data.items.map((i) => i.product_id)
        } catch { this.items = []; this.ids = [] }
      } else {
        this.ids = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]')
      }
    },

    async toggle(productId) {
      const auth = useAuthStore()
      if (auth.isLoggedIn) {
        if (this.ids.includes(productId)) {
          const { data } = await api.delete(`/wishlist/${productId}`)
          this.items = data.items
        } else {
          const { data } = await api.post('/wishlist', { product_id: productId })
          this.items = data.items
        }
        this.ids = this.items.map((i) => i.product_id)
      } else {
        this.ids = this.ids.includes(productId)
          ? this.ids.filter((id) => id !== productId)
          : [...this.ids, productId]
        localStorage.setItem(LOCAL_KEY, JSON.stringify(this.ids))
      }
    },
  },
})
